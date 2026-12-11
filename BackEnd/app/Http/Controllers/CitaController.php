<?php

namespace App\Http\Controllers;

use App\Models\Cita;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;

class CitaController extends Controller
{
    private const ESTADOS_VALIDOS = 'Pendiente,Confirmada,Completada,Cancelada';
    private const MODALIDADES_VALIDAS = 'Presencial,Virtual';

    private function resolveAuthUser(Request $request)
    {
        $user = $request->user() ?? auth()->user();
        if (!$user) {
            try {
                $user = auth('api')->user();
            } catch (\Throwable $e) {
                $user = null;
            }
        }
        return $user;
    }

    private function isAdminUser($user): bool
    {
        return $user && strtolower(trim((string) ($user->role ?? ''))) === 'admin';
    }

    /**
     * Listar citas: admin ve todas; usuario normal solo ve las suyas.
     */
    public function index(Request $request)
    {
        $user = $this->resolveAuthUser($request);
        if (!$user) {
            return response()->json(['message' => 'Unauthorized'], 401);
        }

        $relations = ['user:id,name,email,role'];
        if (class_exists(\App\Models\Pedido::class) && Schema::hasTable('pedidos')) {
            $relations[] = 'pedido:id,user_id,codigo_registro,nombre_producto,estado';
        }

        $query = Cita::with($relations);

        if (!$this->isAdminUser($user)) {
            $query->where('user_id', $user->id);
        } else {
            if ($request->filled('estado') && $request->get('estado') !== 'Todos') {
                $query->where('estado', $request->get('estado'));
            }
            if ($request->filled('modalidad') && $request->get('modalidad') !== 'Todas') {
                $query->where('modalidad', $request->get('modalidad'));
            }
            if ($request->filled('fecha')) {
                $query->whereDate('fecha', $request->get('fecha'));
            }
        }

        $citas = $query
            ->orderBy('fecha', 'asc')
            ->orderBy('hora', 'asc')
            ->orderBy('id', 'desc')
            ->get();

        return response()->json($citas, 200);
    }

    /**
     * Consultar horas ocupadas en una fecha específica para evitar cruces.
     */
    public function horasOcupadas(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'fecha'      => 'required|date',
            'exclude_id' => 'nullable|integer',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        $query = Cita::whereDate('fecha', $request->get('fecha'))
            ->where('estado', '!=', 'Cancelada');

        if ($request->filled('exclude_id')) {
            $query->where('id', '!=', (int) $request->get('exclude_id'));
        }

        $horas = $query->pluck('hora')->values();

        return response()->json(['horas_ocupadas' => $horas], 200);
    }

    /**
     * Ver una cita específica (solo admin o dueño).
     */
    public function show(Request $request, $id)
    {
        $user = $this->resolveAuthUser($request);
        if (!$user) {
            return response()->json(['message' => 'Unauthorized'], 401);
        }

        $cita = Cita::with('user:id,name,email,role')->find($id);
        if (!$cita) {
            return response()->json(['message' => 'Cita no encontrada'], 404);
        }

        if (!$this->isAdminUser($user) && (int) $cita->user_id !== (int) $user->id) {
            return response()->json(['message' => 'No tienes permiso para ver esta cita'], 403);
        }

        return response()->json($cita, 200);
    }

    /**
     * Agendar una nueva cita: siempre inicia en estado 'Pendiente'.
     */
    public function store(Request $request)
    {
        $user = $this->resolveAuthUser($request);
        if (!$user) {
            return response()->json(['message' => 'Unauthorized'], 401);
        }

        $validator = Validator::make($request->all(), [
            'pedido_id'      => 'nullable|integer',
            'nombre_cliente' => 'required|string|max:150',
            'telefono'       => 'required|string|max:30',
            'email'          => 'nullable|email|max:150',
            'tipo_servicio'  => 'required|string|max:100',
            'modalidad'      => 'nullable|string|in:' . self::MODALIDADES_VALIDAS,
            'fecha'          => 'required|date|after_or_equal:today',
            'hora'           => ['required', 'string', 'regex:/^\d{2}:\d{2}$/'],
            'notas'          => 'nullable|string|max:1000',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'message' => 'Error de validación',
                'errors'  => $validator->errors(),
            ], 422);
        }

        try {
            $data = $validator->validated();

            $pedidoIdValidado = null;
            if (!empty($data['pedido_id']) && class_exists(\App\Models\Pedido::class) && Schema::hasTable('pedidos')) {
                $pedido = \App\Models\Pedido::find((int) $data['pedido_id']);
                if (!$pedido) {
                    return response()->json([
                        'message' => 'El pedido seleccionado no existe.',
                        'errors'  => ['pedido_id' => ['El pedido seleccionado no existe.']],
                    ], 422);
                }
                if (!$this->isAdminUser($user) && isset($pedido->user_id) && (int) $pedido->user_id !== (int) $user->id) {
                    return response()->json([
                        'message' => 'No puedes asociar un pedido que no pertenece a tu cuenta.',
                    ], 403);
                }
                $pedidoIdValidado = $pedido->id;
            }

            $resultado = DB::transaction(function () use ($data, $user, $pedidoIdValidado) {
                $conflicto = Cita::whereDate('fecha', $data['fecha'])
                    ->where('hora', $data['hora'])
                    ->where('estado', '!=', 'Cancelada')
                    ->lockForUpdate()
                    ->exists();

                if ($conflicto) {
                    return [
                        'conflict' => true,
                        'message'  => "El horario {$data['hora']} del día {$data['fecha']} ya está ocupado. Elige otro bloque.",
                    ];
                }

                do {
                    $codigo = 'CT-' . date('Y') . '-' . strtoupper(Str::random(5));
                } while (Cita::where('codigo_cita', $codigo)->exists());

                $payload = [
                    'codigo_cita'    => $codigo,
                    'user_id'        => $user->id,
                    'pedido_id'      => $pedidoIdValidado,
                    'nombre_cliente' => trim($data['nombre_cliente']),
                    'telefono'       => trim($data['telefono']),
                    'email'          => isset($data['email']) && $data['email'] !== ''
                        ? strtolower(trim($data['email']))
                        : ($user->email ?? null),
                    'tipo_servicio'  => trim($data['tipo_servicio']),
                    'modalidad'      => $data['modalidad'] ?? 'Presencial',
                    'fecha'          => $data['fecha'],
                    'hora'           => $data['hora'],
                    'notas'          => isset($data['notas']) ? trim($data['notas']) : null,
                    'estado'         => 'Pendiente',
                ];

                $filtrados = array_filter(
                    $payload,
                    fn($key) => Schema::hasColumn('citas', $key),
                    ARRAY_FILTER_USE_KEY
                );

                $cita = Cita::create($filtrados);

                return [
                    'conflict' => false,
                    'cita'     => $cita,
                ];
            });

            if (!empty($resultado['conflict'])) {
                return response()->json([
                    'message' => $resultado['message'],
                    'errors'  => ['hora' => [$resultado['message']]],
                ], 422);
            }

            return response()->json([
                'message' => 'Cita agendada correctamente',
                'data'    => $resultado['cita'],
            ], 201);
        } catch (\Throwable $e) {
            return response()->json([
                'message' => 'Error al agendar la cita',
                'error'   => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Editar cita: el usuario dueño puede editar datos de su cita (no puede cambiar libremente el estado);
     * el admin también puede actualizar estado y notas_admin.
     */
    public function update(Request $request, $id)
    {
        $user = $this->resolveAuthUser($request);
        if (!$user) {
            return response()->json(['message' => 'Unauthorized'], 401);
        }

        $cita = Cita::find($id);
        if (!$cita) {
            return response()->json(['message' => 'Cita no encontrada'], 404);
        }

        $isAdmin = $this->isAdminUser($user);

        if (!$isAdmin && (int) $cita->user_id !== (int) $user->id) {
            return response()->json(['message' => 'No tienes permiso para editar esta cita'], 403);
        }

        if (!$isAdmin && in_array($cita->estado, ['Completada', 'Cancelada'], true)) {
            return response()->json([
                'message' => 'No puedes editar una cita completada o cancelada.',
            ], 422);
        }

        $validator = Validator::make($request->all(), [
            'pedido_id'      => 'sometimes|nullable|integer',
            'nombre_cliente' => 'sometimes|required|string|max:150',
            'telefono'       => 'sometimes|required|string|max:30',
            'email'          => 'sometimes|nullable|email|max:150',
            'tipo_servicio'  => 'sometimes|required|string|max:100',
            'modalidad'      => 'sometimes|nullable|string|in:' . self::MODALIDADES_VALIDAS,
            'fecha'          => 'sometimes|required|date|after_or_equal:today',
            'hora'           => ['sometimes', 'required', 'string', 'regex:/^\d{2}:\d{2}$/'],
            'notas'          => 'sometimes|nullable|string|max:1000',
            'estado'         => 'sometimes|required|string|in:' . self::ESTADOS_VALIDOS,
            'notas_admin'    => 'sometimes|nullable|string|max:1000',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'message' => 'Error de validación',
                'errors'  => $validator->errors(),
            ], 422);
        }

        try {
            $data = $validator->validated();

            $resultado = DB::transaction(function () use ($cita, $data, $isAdmin) {
                $fechaFinal = $data['fecha'] ?? $cita->fecha->format('Y-m-d');
                $horaFinal  = $data['hora'] ?? $cita->hora;

                $estadoSolicitado = $isAdmin && isset($data['estado']) ? $data['estado'] : $cita->estado;

                if ($estadoSolicitado !== 'Cancelada') {
                    $conflicto = Cita::where('id', '!=', $cita->id)
                        ->whereDate('fecha', $fechaFinal)
                        ->where('hora', $horaFinal)
                        ->where('estado', '!=', 'Cancelada')
                        ->lockForUpdate()
                        ->exists();

                    if ($conflicto) {
                        return [
                            'conflict' => true,
                            'message'  => "El horario {$horaFinal} del día {$fechaFinal} ya está ocupado.",
                        ];
                    }
                }

                $payload = [];
                foreach (['pedido_id', 'nombre_cliente', 'telefono', 'email', 'tipo_servicio', 'modalidad', 'fecha', 'hora', 'notas'] as $campo) {
                    if (array_key_exists($campo, $data) && Schema::hasColumn('citas', $campo)) {
                        $payload[$campo] = $data[$campo];
                    }
                }

                if ($isAdmin) {
                    if (array_key_exists('estado', $data) && Schema::hasColumn('citas', 'estado')) {
                        $payload['estado'] = $data['estado'];
                    }
                    if (array_key_exists('notas_admin', $data) && Schema::hasColumn('citas', 'notas_admin')) {
                        $payload['notas_admin'] = $data['notas_admin'];
                    }
                }

                $cita->update($payload);

                return [
                    'conflict' => false,
                    'cita'     => $cita->fresh(),
                ];
            });

            if (!empty($resultado['conflict'])) {
                return response()->json([
                    'message' => $resultado['message'],
                    'errors'  => ['hora' => [$resultado['message']]],
                ], 422);
            }

            return response()->json([
                'message' => 'Cita actualizada correctamente',
                'data'    => $resultado['cita'],
            ], 200);
        } catch (\Throwable $e) {
            return response()->json([
                'message' => 'Error al actualizar la cita',
                'error'   => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Cancelar cita por parte del usuario dueño (o admin).
     */
    public function cancelar(Request $request, $id)
    {
        $user = $this->resolveAuthUser($request);
        if (!$user) {
            return response()->json(['message' => 'Unauthorized'], 401);
        }

        $cita = Cita::find($id);
        if (!$cita) {
            return response()->json(['message' => 'Cita no encontrada'], 404);
        }

        if (!$this->isAdminUser($user) && (int) $cita->user_id !== (int) $user->id) {
            return response()->json(['message' => 'No tienes permiso para cancelar esta cita'], 403);
        }

        if ($cita->estado === 'Completada') {
            return response()->json(['message' => 'No puedes cancelar una cita ya completada'], 422);
        }

        if ($cita->estado === 'Cancelada') {
            return response()->json(['message' => 'Esta cita ya está cancelada'], 422);
        }

        $cita->update(['estado' => 'Cancelada']);

        return response()->json([
            'message' => 'Cita cancelada correctamente',
            'data'    => $cita->fresh(),
        ], 200);
    }

    /**
     * Actualizar estado y notas administrativas (solo admin).
     */
    public function updateEstado(Request $request, $id)
    {
        $user = $this->resolveAuthUser($request);
        if (!$user) {
            return response()->json(['message' => 'Unauthorized'], 401);
        }

        if (!$this->isAdminUser($user)) {
            return response()->json(['message' => 'Forbidden: admin access required'], 403);
        }

        $validator = Validator::make($request->all(), [
            'estado'      => 'required|string|in:' . self::ESTADOS_VALIDOS,
            'notas_admin' => 'nullable|string|max:1000',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'message' => 'Error de validación',
                'errors'  => $validator->errors(),
            ], 422);
        }

        $cita = Cita::find($id);
        if (!$cita) {
            return response()->json(['message' => 'Cita no encontrada'], 404);
        }

        $data = $validator->validated();
        $payload = ['estado' => $data['estado']];

        if (array_key_exists('notas_admin', $data) && Schema::hasColumn('citas', 'notas_admin')) {
            $payload['notas_admin'] = $data['notas_admin'];
        }

        $cita->update($payload);

        return response()->json([
            'message' => 'Estado de cita actualizado correctamente',
            'data'    => $cita->fresh(),
        ], 200);
    }

    /**
     * Eliminar cita (solo admin).
     */
    public function destroy(Request $request, $id)
    {
        $user = $this->resolveAuthUser($request);
        if (!$user) {
            return response()->json(['message' => 'Unauthorized'], 401);
        }

        if (!$this->isAdminUser($user)) {
            return response()->json(['message' => 'Forbidden: admin access required'], 403);
        }

        $cita = Cita::find($id);
        if (!$cita) {
            return response()->json(['message' => 'Cita no encontrada'], 404);
        }

        $cita->delete();

        return response()->json(['message' => 'Cita eliminada correctamente'], 200);
    }
}
