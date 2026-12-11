<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Pedido;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

class PedidoVerificadorController extends Controller
{
    public function buscarPorCodigo(string $codigo)
    {
        $codigoLimpio = strtoupper(trim($codigo));

        if ($codigoLimpio === '') {
            return response()->json([
                'success' => false,
                'message' => 'Debes ingresar un código de registro válido.'
            ], 422);
        }

        try {
            $pedido = Pedido::whereRaw('UPPER(codigo_registro) = ?', [$codigoLimpio])->first();

            if (!$pedido) {
                return response()->json([
                    'success' => false,
                    'message' => "No se encontró ningún pedido con el código {$codigoLimpio}."
                ], 404);
            }

            $otrosPedidos = $this->obtenerPedidosRelacionados($pedido);

            return response()->json([
                'success' => true,
                'data' => $this->formatearPedido($pedido, $otrosPedidos)
            ]);
        } catch (\Throwable $e) {
            return response()->json([
                'success' => false,
                'message' => 'Error al buscar el pedido: ' . $e->getMessage()
            ], 500);
        }
    }

    public function confirmarEntrega(Request $request)
    {
        $validated = $request->validate([
            'codigo' => 'required|string|max:100',
            'observacion' => 'nullable|string|max:255',
        ]);

        $codigoLimpio = strtoupper(trim($validated['codigo']));

        try {
            $pedidoActualizado = DB::transaction(function () use ($codigoLimpio, $validated) {
                $pedido = Pedido::whereRaw('UPPER(codigo_registro) = ?', [$codigoLimpio])
                    ->lockForUpdate()
                    ->first();

                if (!$pedido) {
                    return [
                        'status' => 404,
                        'payload' => [
                            'success' => false,
                            'message' => "No existe un pedido con el código {$codigoLimpio}."
                        ]
                    ];
                }

                $estadoActual = strtolower(trim((string) ($pedido->estado ?? '')));

                if (str_contains($estadoActual, 'cancel')) {
                    return [
                        'status' => 409,
                        'payload' => [
                            'success' => false,
                            'message' => "El pedido {$codigoLimpio} está CANCELADO y no puede marcarse como entregado."
                        ]
                    ];
                }

                $yaVerificado = $this->esEstadoVerificado($estadoActual);

                if ($yaVerificado) {
                    return [
                        'status' => 409,
                        'payload' => [
                            'success' => false,
                            'already_verified' => true,
                            'message' => "El pedido {$codigoLimpio} ya fue entregado y confirmado anteriormente."
                        ]
                    ];
                }

                $pedido->estado = $this->resolverEstadoEntregaCompatible();

                if (Schema::hasColumn('pedidos', 'observacion_entrega') && !empty($validated['observacion'])) {
                    $pedido->observacion_entrega = $validated['observacion'];
                }

                $pedido->save();
                $otrosPedidos = $this->obtenerPedidosRelacionados($pedido);

                return [
                    'status' => 200,
                    'payload' => [
                        'success' => true,
                        'message' => "Pedido {$codigoLimpio} marcado como ENTREGADO y CONFIRMADO con éxito.",
                        'data' => $this->formatearPedido($pedido, $otrosPedidos)
                    ]
                ];
            });

            return response()->json($pedidoActualizado['payload'], $pedidoActualizado['status']);
        } catch (\Throwable $e) {
            return response()->json([
                'success' => false,
                'message' => 'Ocurrió un error al confirmar la entrega del pedido: ' . $e->getMessage()
            ], 500);
        }
    }

    private function obtenerValoresEnumEstado(): array
    {
        if (!Schema::hasColumn('pedidos', 'estado')) {
            return [];
        }

        $columna = DB::selectOne("SHOW COLUMNS FROM `pedidos` LIKE 'estado'");
        $tipo = (string) ($columna->Type ?? '');

        if (!str_starts_with(strtolower($tipo), 'enum(')) {
            return [];
        }

        preg_match_all("/'((?:\\\\'|[^'])*)'/", $tipo, $matches);
        return array_map(
            fn ($val) => str_replace("\\'", "'", $val),
            $matches[1] ?? []
        );
    }

    private function resolverEstadoEntregaCompatible(): string
    {
        $valoresEnum = $this->obtenerValoresEnumEstado();

        if (empty($valoresEnum)) {
            return 'Entregado y Confirmado';
        }

        $preferencias = [
            'Entregado y Confirmado',
            'Entregado',
            'Confirmado',
            'Completado',
        ];

        foreach ($preferencias as $candidato) {
            foreach ($valoresEnum as $permitido) {
                if (strtolower($permitido) === strtolower($candidato)) {
                    return $permitido;
                }
            }
        }

        foreach ($valoresEnum as $permitido) {
            $baja = strtolower($permitido);
            if (str_contains($baja, 'entreg') || str_contains($baja, 'confirm')) {
                return $permitido;
            }
        }

        return $valoresEnum[0];
    }

    private function esEstadoVerificado(string $estadoLower): bool
    {
        $tieneEntregado = str_contains($estadoLower, 'entregad') || str_contains($estadoLower, 'completad');
        $tieneConfirmado = str_contains($estadoLower, 'confirmad');

        return ($tieneEntregado && $tieneConfirmado)
            || in_array($estadoLower, ['entregado', 'confirmado', 'entregado y confirmado', 'completado'], true);
    }

    private function obtenerPedidosRelacionados(Pedido $pedido): array
    {
        $query = Pedido::query()->where('id', '!=', $pedido->id);

        if (!empty($pedido->email_cliente)) {
            $query->where('email_cliente', $pedido->email_cliente);
        } elseif (!empty($pedido->user_id)) {
            $query->where('user_id', $pedido->user_id);
        } elseif (!empty($pedido->nombre_cliente)) {
            $query->where('nombre_cliente', $pedido->nombre_cliente);
        } else {
            return [];
        }

        return $query
            ->orderByDesc('id')
            ->limit(5)
            ->get(['id', 'codigo_registro', 'nombre_producto', 'cantidad', 'estado'])
            ->toArray();
    }

    private function formatearPedido(Pedido $pedido, array $otrosPedidos = []): array
    {
        $estadoTexto = (string) ($pedido->estado ?? 'Pendiente');
        $lower = strtolower(trim($estadoTexto));

        $entregado = str_contains($lower, 'entregad') || str_contains($lower, 'completad');
        $confirmado = str_contains($lower, 'confirmad') || $entregado;

        return [
            'id' => $pedido->id,
            'codigo' => $pedido->codigo_registro,
            'estado' => $estadoTexto,
            'confirmado' => $confirmado,
            'entregado' => $entregado,
            'cliente_nombre' => $pedido->nombre_cliente ?: 'Cliente registrado',
            'email_cliente' => $pedido->email_cliente ?: '—',
            'telefono' => $pedido->telefono ?: '—',
            'direccion' => $pedido->direccion ?: '—',
            'nombre_producto' => $pedido->nombre_producto ?: '—',
            'talla' => $pedido->talla ?: '—',
            'color' => $pedido->color ?: '—',
            'cantidad' => $pedido->cantidad ?? 1,
            'otros_pedidos_cliente' => $otrosPedidos,
        ];
    }
}
