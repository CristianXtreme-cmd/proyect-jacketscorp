<?php

namespace App\Http\Controllers;

use App\Models\Inventario;
use App\Models\Pedido;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;

class PedidoController extends Controller
{
    private const ESTADOS_VALIDOS = 'Pendiente,En proceso,Entregado,Cancelado';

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

    private function calcularEstadoInventario(int $cantidad, int $stockMinimo, ?string $estadoActual = null): string
    {
        if ($cantidad <= 0) {
            return 'Agotado';
        }
        if ($cantidad <= $stockMinimo) {
            return 'Stock Bajo';
        }
        if ($estadoActual && in_array($estadoActual, ['Agotado', 'Stock Bajo'], true)) {
            return 'Disponible';
        }
        return $estadoActual ?: 'Disponible';
    }

    private function localizarInventario(?int $idProducto, string $nombreProducto): ?Inventario
    {
        if (!Schema::hasTable('inventarios')) {
            return null;
        }

        if ($idProducto) {
            $item = Inventario::where('id_producto', $idProducto)->lockForUpdate()->first();
            if ($item) {
                return $item;
            }
        }

        $nombreLimpio = trim($nombreProducto);
        if ($nombreLimpio !== '') {
            return Inventario::whereRaw('LOWER(nombre) = ?', [mb_strtolower($nombreLimpio)])
                ->lockForUpdate()
                ->first();
        }

        return null;
    }

    /**
     * Obtener pedidos (admin ve todos; si no es admin, filtra por usuario autenticado)
     */
    public function getPedidos(Request $request)
    {
        $user = $this->resolveAuthUser($request);
        $isAdmin = $user && strtolower(trim((string) ($user->role ?? ''))) === 'admin';

        if (!$isAdmin) {
            if (!$user || !Schema::hasColumn('pedidos', 'user_id')) {
                return response()->json([], 200);
            }
            $pedidos = Pedido::where('user_id', $user->id)->orderBy('id', 'desc')->get();
            return response()->json($pedidos, 200);
        }

        $pedidos = Pedido::orderBy('id', 'desc')->get();
        return response()->json($pedidos, 200);
    }

    /**
     * Obtener un pedido por ID (solo admin o dueño del pedido)
     */
    public function getPedidoById(Request $request, $id)
    {
        $pedido = Pedido::find($id);

        if (!$pedido) {
            return response()->json(['message' => 'Pedido no encontrado'], 404);
        }

        $user = $this->resolveAuthUser($request);
        $isAdmin = $user && strtolower(trim((string) ($user->role ?? ''))) === 'admin';

        if (!$isAdmin && $user && Schema::hasColumn('pedidos', 'user_id') && (int) $pedido->user_id !== (int) $user->id) {
            return response()->json(['message' => 'No tienes permiso para ver este pedido'], 403);
        }

        return response()->json($pedido, 200);
    }

    /**
     * Crear nuevo pedido, generar código de registro único y descontar stock automáticamente en inventario
     */
    public function addPedido(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'id_producto'     => 'nullable|integer|min:1',
            'nombre_producto' => 'required|string|max:255',
            'talla'           => 'nullable|string|max:10',
            'color'           => 'nullable|string|max:50',
            'cantidad'        => 'required|integer|min:1',
            'nombre_cliente'  => 'required|string|max:255',
            'telefono'        => 'required|string|max:20',
            'direccion'       => 'required|string|max:500',
            'estado'          => 'nullable|string|in:' . self::ESTADOS_VALIDOS,
        ]);

        if ($validator->fails()) {
            return response()->json([
                'message' => 'Error de validación',
                'errors'  => $validator->errors()
            ], 422);
        }

        try {
            $resultado = DB::transaction(function () use ($request, $validator) {
                $data = $validator->validated();
                $cantidadSolicitada = (int) $data['cantidad'];
                $idProducto = isset($data['id_producto']) ? (int) $data['id_producto'] : null;

                $inventario = $this->localizarInventario($idProducto, $data['nombre_producto']);

                if ($inventario) {
                    $stockActual = (int) $inventario->cantidad;
                    $stockMinimo = (int) ($inventario->stock_minimo ?? 0);

                    if ($stockActual < $cantidadSolicitada) {
                        return [
                            'error' => true,
                            'status' => 422,
                            'message' => "Stock insuficiente para '{$inventario->nombre}'. Disponible: {$stockActual}, solicitado: {$cantidadSolicitada}.",
                            'errors' => [
                                'cantidad' => ["Solo hay {$stockActual} unidades disponibles en inventario."]
                            ]
                        ];
                    }

                    $nuevoStock = $stockActual - $cantidadSolicitada;
                    $inventario->cantidad = $nuevoStock;

                    if (Schema::hasColumn('inventarios', 'estado')) {
                        $inventario->estado = $this->calcularEstadoInventario(
                            $nuevoStock,
                            $stockMinimo,
                            $inventario->estado
                        );
                    }

                    $inventario->save();
                }

                if (Schema::hasColumn('pedidos', 'estado')) {
                    $data['estado'] = $data['estado'] ?? 'Pendiente';
                } else {
                    unset($data['estado']);
                }

                $user = $this->resolveAuthUser($request);
                if ($user && Schema::hasColumn('pedidos', 'user_id')) {
                    $data['user_id'] = $user->id;
                }

                if (Schema::hasColumn('pedidos', 'codigo_registro')) {
                    do {
                        $codigo = 'JC-' . date('Y') . '-' . strtoupper(Str::random(5));
                    } while (Pedido::where('codigo_registro', $codigo)->exists());

                    $data['codigo_registro'] = $codigo;
                }

                $payloadPedido = array_filter(
                    $data,
                    fn($key) => Schema::hasColumn('pedidos', $key),
                    ARRAY_FILTER_USE_KEY
                );

                $pedido = Pedido::create($payloadPedido);

                return [
                    'error' => false,
                    'pedido' => $pedido,
                    'inventario' => $inventario,
                ];
            });

            if (!empty($resultado['error'])) {
                return response()->json([
                    'message' => $resultado['message'],
                    'errors'  => $resultado['errors'] ?? null,
                ], $resultado['status']);
            }

            return response()->json([
                'message'         => 'Pedido creado y stock actualizado satisfactoriamente',
                'codigo_registro' => $resultado['pedido']->codigo_registro ?? null,
                'data'            => $resultado['pedido'],
                'inventario'      => $resultado['inventario'],
            ], 201);

        } catch (\Throwable $e) {
            Log::error('Error en PedidoController@addPedido: ' . $e->getMessage());
            return response()->json([
                'message' => 'Error interno al crear el pedido',
                'error'   => config('app.debug') ? $e->getMessage() : null
            ], 500);
        }
    }

    /**
     * Actualizar pedido por ID (Admin) y ajustar inventario si cambia la cantidad o el estado
     */
    public function updatePedidoById(Request $request, $id)
    {
        $pedido = Pedido::find($id);

        if (!$pedido) {
            return response()->json(['message' => 'Pedido no encontrado'], 404);
        }

        $rules = [
            'nombre_producto' => 'sometimes|string|max:255',
            'talla'           => 'sometimes|nullable|string|max:10',
            'color'           => 'sometimes|nullable|string|max:50',
            'cantidad'        => 'sometimes|integer|min:1',
            'nombre_cliente'  => 'sometimes|string|max:255',
            'telefono'        => 'sometimes|string|max:20',
            'direccion'       => 'sometimes|string|max:500',
        ];

        if (Schema::hasColumn('pedidos', 'estado')) {
            $rules['estado'] = 'sometimes|string|in:' . self::ESTADOS_VALIDOS;
        }

        $validator = Validator::make($request->all(), $rules);

        if ($validator->fails()) {
            return response()->json([
                'message' => 'Error de validación',
                'errors'  => $validator->errors()
            ], 422);
        }

        try {
            $actualizado = DB::transaction(function () use ($pedido, $validator) {
                $data = $validator->validated();
                $cantAnterior = (int) ($pedido->cantidad ?? 0);
                $estadoAnterior = Schema::hasColumn('pedidos', 'estado')
                    ? (string) ($pedido->estado ?? 'Pendiente')
                    : 'Pendiente';

                $cantNueva = array_key_exists('cantidad', $data)
                    ? (int) $data['cantidad']
                    : $cantAnterior;
                $estadoNuevo = array_key_exists('estado', $data)
                    ? (string) $data['estado']
                    : $estadoAnterior;

                $nombreBusqueda = (string) ($data['nombre_producto'] ?? $pedido->nombre_producto ?? '');
                $inventario = $this->localizarInventario(null, $nombreBusqueda);

                if ($inventario) {
                    $stockMinimo = (int) ($inventario->stock_minimo ?? 0);
                    $wasCancelado = strtolower($estadoAnterior) === 'cancelado';
                    $nowCancelado = strtolower($estadoNuevo) === 'cancelado';

                    $deltaReponer = 0;
                    if (!$wasCancelado && $nowCancelado) {
                        $deltaReponer = $cantAnterior;
                    } elseif ($wasCancelado && !$nowCancelado) {
                        $deltaReponer = -$cantNueva;
                    } elseif (!$wasCancelado && !$nowCancelado && $cantNueva !== $cantAnterior) {
                        $deltaReponer = $cantAnterior - $cantNueva;
                    }

                    if ($deltaReponer < 0) {
                        $necesario = abs($deltaReponer);
                        if ((int) $inventario->cantidad < $necesario) {
                            return [
                                'error' => true,
                                'message' => "Stock insuficiente para '{$inventario->nombre}'. Disponible: {$inventario->cantidad}, adicional requerido: {$necesario}."
                            ];
                        }
                    }

                    if ($deltaReponer !== 0) {
                        $nuevoStock = max(0, (int) $inventario->cantidad + $deltaReponer);
                        $inventario->cantidad = $nuevoStock;
                        if (Schema::hasColumn('inventarios', 'estado')) {
                            $inventario->estado = $this->calcularEstadoInventario(
                                $nuevoStock,
                                $stockMinimo,
                                $inventario->estado
                            );
                        }
                        $inventario->save();
                    }
                }

                $pedido->update($data);
                return ['error' => false, 'pedido' => $pedido->fresh()];
            });

            if (!empty($actualizado['error'])) {
                return response()->json(['message' => $actualizado['message']], 422);
            }

            return response()->json([
                'message' => 'Pedido modificado satisfactoriamente',
                'data'    => $actualizado['pedido']
            ], 200);
        } catch (\Throwable $e) {
            Log::error('Error en PedidoController@updatePedidoById: ' . $e->getMessage());
            return response()->json([
                'message' => 'Error interno al actualizar el pedido'
            ], 500);
        }
    }

    /**
     * Cancelar pedido (Usuario dueño o Admin) y reponer stock si aplica
     */
    public function cancelPedido(Request $request, $id)
    {
        $pedido = Pedido::find($id);

        if (!$pedido) {
            return response()->json(['message' => 'Pedido no encontrado'], 404);
        }

        $user = $this->resolveAuthUser($request);
        $isAdmin = $user && strtolower(trim((string) ($user->role ?? ''))) === 'admin';

        if (!$isAdmin && $user && Schema::hasColumn('pedidos', 'user_id') && (int) $pedido->user_id !== (int) $user->id) {
            return response()->json(['message' => 'No tienes permiso para cancelar este pedido'], 403);
        }

        $estadoActual = Schema::hasColumn('pedidos', 'estado') ? ($pedido->estado ?? 'Pendiente') : 'Pendiente';

        if ($estadoActual === 'Entregado') {
            return response()->json(['message' => 'No puedes cancelar un pedido que ya fue entregado'], 422);
        }

        if ($estadoActual === 'Cancelado') {
            return response()->json(['message' => 'Este pedido ya está cancelado'], 422);
        }

        DB::transaction(function () use ($pedido) {
            if (Schema::hasColumn('pedidos', 'estado')) {
                $pedido->update(['estado' => 'Cancelado']);
            }

            $inventario = $this->localizarInventario(null, (string) $pedido->nombre_producto);
            if ($inventario) {
                $cantidadDevuelta = (int) ($pedido->cantidad ?? 0);
                $stockMinimo = (int) ($inventario->stock_minimo ?? 0);
                $nuevoStock = (int) $inventario->cantidad + $cantidadDevuelta;

                $inventario->cantidad = $nuevoStock;
                if (Schema::hasColumn('inventarios', 'estado')) {
                    $inventario->estado = $this->calcularEstadoInventario(
                        $nuevoStock,
                        $stockMinimo,
                        $inventario->estado
                    );
                }
                $inventario->save();
            }
        });

        return response()->json([
            'message' => 'Pedido cancelado y stock repuesto correctamente',
            'data'    => $pedido->fresh()
        ], 200);
    }

    /**
     * Eliminar pedido por ID (Admin) y reponer stock si no estaba entregado ni cancelado
     */
    public function deletePedidoById($id)
    {
        $pedido = Pedido::find($id);

        if (!$pedido) {
            return response()->json(['message' => 'Pedido no encontrado'], 404);
        }

        try {
            DB::transaction(function () use ($pedido) {
                $estadoActual = Schema::hasColumn('pedidos', 'estado')
                    ? strtolower((string) ($pedido->estado ?? 'Pendiente'))
                    : 'pendiente';
                $cantidad = (int) ($pedido->cantidad ?? 0);

                if ($estadoActual !== 'cancelado' && $estadoActual !== 'entregado' && $cantidad > 0) {
                    $inventario = $this->localizarInventario(null, (string) ($pedido->nombre_producto ?? ''));
                    if ($inventario) {
                        $nuevoStock = (int) $inventario->cantidad + $cantidad;
                        $stockMinimo = (int) ($inventario->stock_minimo ?? 0);
                        $inventario->cantidad = $nuevoStock;
                        if (Schema::hasColumn('inventarios', 'estado')) {
                            $inventario->estado = $this->calcularEstadoInventario(
                                $nuevoStock,
                                $stockMinimo,
                                $inventario->estado
                            );
                        }
                        $inventario->save();
                    }
                }

                $pedido->delete();
            });

            return response()->json(['message' => 'Pedido eliminado satisfactoriamente'], 200);
        } catch (\Throwable $e) {
            Log::error('Error en PedidoController@deletePedidoById: ' . $e->getMessage());
            return response()->json(['message' => 'Error interno al eliminar el pedido'], 500);
        }
    }
}
