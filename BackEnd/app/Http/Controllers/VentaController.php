<?php

namespace App\Http\Controllers;

use App\Models\DetalleVenta;
use App\Models\Inventario;
use App\Models\Product;
use App\Models\Venta;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Validator;

class VentaController extends Controller
{
    private function resolverNombreProductoPorId(?int $idProducto): ?string
    {
        if (!$idProducto) {
            return null;
        }

        if (Schema::hasTable('inventarios')) {
            $inv = Inventario::where('id_producto', $idProducto)->first()
                ?? Inventario::find($idProducto);
            if ($inv && !empty($inv->nombre)) {
                return (string) $inv->nombre;
            }
        }

        if (Schema::hasTable('products')) {
            $prod = Product::find($idProducto);
            if ($prod && !empty($prod->nombre)) {
                return (string) $prod->nombre;
            }
        }

        return null;
    }

    private function adjuntarNombreProducto($ventas)
    {
        $detallesPorVenta = [];
        if (Schema::hasTable('detalle_ventas')) {
            $ids = $ventas->pluck('id')->filter()->values();
            if ($ids->isNotEmpty()) {
                $detalles = DetalleVenta::whereIn('id_venta', $ids)->get();
                foreach ($detalles as $det) {
                    $detallesPorVenta[(int) $det->id_venta][] = $det;
                }
            }
        }

        return $ventas->map(function ($venta) use ($detallesPorVenta) {
            $nombre = $venta->nombre_producto ?? $venta->producto ?? null;

            if (!$nombre && isset($detallesPorVenta[(int) $venta->id])) {
                $nombres = [];
                foreach ($detallesPorVenta[(int) $venta->id] as $det) {
                    $n = $det->nombre_producto
                        ?? $this->resolverNombreProductoPorId((int) $det->id_producto);
                    if ($n && !in_array($n, $nombres, true)) {
                        $nombres[] = $n;
                    }
                }
                if (!empty($nombres)) {
                    $nombre = implode(', ', $nombres);
                }
            }

            if (!$nombre && Schema::hasColumn('ventas', 'id_producto') && !empty($venta->id_producto)) {
                $nombre = $this->resolverNombreProductoPorId((int) $venta->id_producto);
            }

            if (!$nombre && Schema::hasColumn('ventas', 'id_pedido') && !empty($venta->id_pedido) && Schema::hasTable('pedidos')) {
                $pedido = DB::table('pedidos')->where('id', $venta->id_pedido)->first();
                if ($pedido && !empty($pedido->nombre_producto)) {
                    $nombre = (string) $pedido->nombre_producto;
                }
            }

            $venta->setAttribute('nombre_producto', $nombre ?: 'Producto JacketsCorp');
            return $venta;
        });
    }

    public function index(Request $request)
    {
        $user = $request->user() ?? auth('api')->user();
        $query = Venta::orderBy('id', 'desc');

        if ($user && strtolower(trim((string) ($user->role ?? ''))) !== 'admin') {
            $query->where(function ($q) use ($user) {
                $hasCondition = false;
                if (Schema::hasColumn('ventas', 'user_id')) {
                    $q->where('user_id', $user->id);
                    $hasCondition = true;
                }
                if (Schema::hasColumn('ventas', 'email_cliente') && !empty($user->email)) {
                    $hasCondition ? $q->orWhere('email_cliente', $user->email) : $q->where('email_cliente', $user->email);
                    $hasCondition = true;
                }
                if (Schema::hasColumn('ventas', 'nombre_cliente') && !empty($user->name)) {
                    $hasCondition ? $q->orWhere('nombre_cliente', $user->name) : $q->where('nombre_cliente', $user->name);
                    $hasCondition = true;
                }
                if (!$hasCondition) {
                    $q->whereRaw('1 = 0');
                }
            });
        } elseif (!$user) {
            return response()->json([], 200);
        }

        $ventas = $this->adjuntarNombreProducto($query->get());
        return response()->json($ventas, 200);
    }

    public function getVentas(Request $request)
    {
        return $this->index($request);
    }

    public function show(Request $request, $id)
    {
        $venta = Venta::find($id);
        if (!$venta) {
            return response()->json(['message' => 'No encontrada'], 404);
        }

        $user = $request->user() ?? auth('api')->user();
        $isAdmin = $user && strtolower(trim((string) ($user->role ?? ''))) === 'admin';

        if (!$isAdmin && $user && Schema::hasColumn('ventas', 'user_id') && (int) $venta->user_id !== (int) $user->id) {
            return response()->json(['message' => 'No tienes permiso para ver esta venta'], 403);
        }

        $enriched = $this->adjuntarNombreProducto(collect([$venta]))->first();
        return response()->json($enriched, 200);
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

    private function descontarStock(int $idProducto, int $cantidadSolicitada): ?Inventario
    {
        if (!Schema::hasTable('inventarios')) {
            return null;
        }

        $inventario = Inventario::where('id_producto', $idProducto)->lockForUpdate()->first();
        if (!$inventario) {
            return null;
        }

        $stockActual = (int) $inventario->cantidad;
        $stockMinimo = (int) ($inventario->stock_minimo ?? 0);

        if ($stockActual < $cantidadSolicitada) {
            throw new \RuntimeException(
                "Stock insuficiente para '{$inventario->nombre}' (ID producto: {$idProducto}). Disponible: {$stockActual}, solicitado: {$cantidadSolicitada}."
            );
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
        return $inventario;
    }

    public function store(Request $request)
    {
        $data = $request->all();
        if (isset($data['metodo_pago'])) {
            $data['metodo_pago'] = strtolower($data['metodo_pago']);
        }

        $validator = Validator::make($data, [
            'id_pedido'              => 'nullable|integer|min:1',
            'fecha'                  => 'required|date',
            'total'                  => 'required|numeric|min:0',
            'metodo_pago'            => 'required|in:efectivo,tarjeta,transferencia',
            'nombre_cliente'         => 'nullable|string|max:255',
            'telefono_cliente'       => 'nullable|string|max:30',
            'email_cliente'          => 'nullable|email|max:255',
            'nombre_producto'        => 'nullable|string|max:255',
            'id_producto'            => 'nullable|integer|min:1',
            'cantidad'               => 'nullable|integer|min:1',
            'precio_unitario'        => 'nullable|numeric|min:0',
            'detalles'               => 'nullable|array',
            'detalles.*.id_producto'     => 'required_with:detalles|integer|min:1',
            'detalles.*.cantidad'        => 'required_with:detalles|integer|min:1',
            'detalles.*.precio_unitario' => 'nullable|numeric|min:0',
            'detalles.*.subtotal'        => 'nullable|numeric|min:0',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        try {
            $validated = $validator->validated();
            $authUser  = $request->user() ?? auth('api')->user();
            $idPedido  = !empty($validated['id_pedido']) ? (int) $validated['id_pedido'] : null;

            if ($idPedido && Schema::hasColumn('ventas', 'id_pedido')) {
                $yaExisteVenta = Venta::where('id_pedido', $idPedido)->exists();
                if ($yaExisteVenta) {
                    return response()->json([
                        'message' => 'Este pedido ya tiene una venta registrada.',
                        'errors'  => ['id_pedido' => ['Este pedido ya tiene una venta registrada.']],
                    ], 422);
                }
            }

            $lineas = [];
            if (!empty($validated['detalles']) && is_array($validated['detalles'])) {
                $lineas = $validated['detalles'];
            } elseif (!empty($validated['id_producto']) && !empty($validated['cantidad'])) {
                $precioUnit = isset($validated['precio_unitario'])
                    ? (float) $validated['precio_unitario']
                    : ((float) $validated['total'] / max(1, (int) $validated['cantidad']));

                $lineas[] = [
                    'id_producto'     => (int) $validated['id_producto'],
                    'nombre_producto' => $validated['nombre_producto'] ?? null,
                    'cantidad'        => (int) $validated['cantidad'],
                    'precio_unitario' => $precioUnit,
                    'subtotal'        => (float) $validated['total'],
                ];
            }

            $resultado = DB::transaction(function () use ($validated, $lineas, $authUser, $idPedido) {
                $nombreProdResuelto = $validated['nombre_producto']
                    ?? (!empty($lineas[0]['id_producto'])
                        ? $this->resolverNombreProductoPorId((int) $lineas[0]['id_producto'])
                        : null);

                $ventaPayload = [
                    'fecha'       => $validated['fecha'],
                    'total'       => $validated['total'],
                    'metodo_pago' => $validated['metodo_pago'],
                ];

                if (Schema::hasColumn('ventas', 'id_pedido')) {
                    $ventaPayload['id_pedido'] = $idPedido;
                }

                if (Schema::hasColumn('ventas', 'user_id') && $authUser) {
                    $ventaPayload['user_id'] = $authUser->id;
                }

                if (Schema::hasColumn('ventas', 'nombre_cliente')) {
                    $ventaPayload['nombre_cliente'] = $validated['nombre_cliente'] ?? null;
                }

                if (Schema::hasColumn('ventas', 'telefono_cliente')) {
                    $ventaPayload['telefono_cliente'] = $validated['telefono_cliente'] ?? null;
                }

                if (Schema::hasColumn('ventas', 'email_cliente')) {
                    $ventaPayload['email_cliente'] = $validated['email_cliente'] ?? ($authUser->email ?? null);
                }

                if (Schema::hasColumn('ventas', 'nombre_producto') && $nombreProdResuelto) {
                    $ventaPayload['nombre_producto'] = $nombreProdResuelto;
                }

                $venta = Venta::create($ventaPayload);

                $detallesCreados = [];
                foreach ($lineas as $linea) {
                    $idProd   = (int) $linea['id_producto'];
                    $cantidad = (int) $linea['cantidad'];
                    $precio   = isset($linea['precio_unitario']) ? (float) $linea['precio_unitario'] : 0.0;
                    $subtotal = isset($linea['subtotal']) ? (float) $linea['subtotal'] : ($cantidad * $precio);

                    $this->descontarStock($idProd, $cantidad);

                    if (Schema::hasTable('detalle_ventas')) {
                        $detPayload = [
                            'id_venta'        => $venta->id,
                            'id_producto'     => $idProd,
                            'cantidad'        => $cantidad,
                            'precio_unitario' => $precio,
                            'subtotal'        => $subtotal,
                        ];
                        if (Schema::hasColumn('detalle_ventas', 'nombre_producto')) {
                            $detPayload['nombre_producto'] = $linea['nombre_producto']
                                ?? $nombreProdResuelto
                                ?? $this->resolverNombreProductoPorId($idProd);
                        }
                        $detallesCreados[] = DetalleVenta::create($detPayload);
                    }
                }

                $venta->setAttribute('nombre_producto', $nombreProdResuelto ?: 'Producto JacketsCorp');

                return [
                    'venta'    => $venta,
                    'detalles' => $detallesCreados,
                ];
            });

            return response()->json([
                'message'  => 'Venta creada y stock actualizado satisfactoriamente',
                'data'     => $resultado['venta'],
                'detalles' => $resultado['detalles'],
            ], 201);
        } catch (\RuntimeException $e) {
            return response()->json([
                'message' => $e->getMessage(),
                'errors'  => ['cantidad' => [$e->getMessage()]],
            ], 422);
        }
    }

    public function update(Request $request, $id)
    {
        $venta = Venta::find($id);
        if (!$venta) {
            return response()->json(['message' => 'No encontrada'], 404);
        }

        $data = $request->all();
        if (isset($data['metodo_pago'])) {
            $data['metodo_pago'] = strtolower($data['metodo_pago']);
        }

        $validator = Validator::make($data, [
            'fecha'            => 'sometimes|date',
            'total'            => 'sometimes|numeric|min:0',
            'metodo_pago'      => 'sometimes|in:efectivo,tarjeta,transferencia',
            'nombre_cliente'   => 'sometimes|nullable|string|max:255',
            'telefono_cliente' => 'sometimes|nullable|string|max:30',
            'nombre_producto'  => 'sometimes|nullable|string|max:255',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        $validated = $validator->validated();
        foreach (['nombre_cliente', 'telefono_cliente', 'nombre_producto'] as $col) {
            if (array_key_exists($col, $validated) && !Schema::hasColumn('ventas', $col)) {
                unset($validated[$col]);
            }
        }

        $venta->update($validated);
        return response()->json(['message' => 'Venta actualizada', 'data' => $venta], 200);
    }

    public function destroy($id)
    {
        $venta = Venta::find($id);
        if (!$venta) {
            return response()->json(['message' => 'Error'], 404);
        }

        DB::transaction(function () use ($venta) {
            if (Schema::hasTable('detalle_ventas')) {
                DetalleVenta::where('id_venta', $venta->id)->delete();
            }
            $venta->delete();
        });

        return response()->json(['message' => 'Venta eliminada'], 200);
    }

    public function getDashboardData()
    {
        $totalVentas    = Venta::count();
        $totalProductos = Product::count();

        return response()->json([
            'ventas'    => $totalVentas,
            'productos' => $totalProductos,
        ]);
    }
}
