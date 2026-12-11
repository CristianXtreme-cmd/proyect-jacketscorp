<?php

namespace App\Http\Controllers;

use App\Models\DetalleVenta;
use App\Models\Inventario;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Validator;

class DetalleVentaController extends Controller
{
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

    private function ajustarStockProducto(int $idProducto, int $delta): ?Inventario
    {
        if (!Schema::hasTable('inventarios') || $delta === 0) {
            return null;
        }

        $inventario = Inventario::where('id_producto', $idProducto)->lockForUpdate()->first();
        if (!$inventario) {
            return null;
        }

        $stockActual = (int) $inventario->cantidad;
        $stockMinimo = (int) ($inventario->stock_minimo ?? 0);

        if ($delta < 0) {
            $necesario = abs($delta);
            if ($stockActual < $necesario) {
                throw new \RuntimeException(
                    "Stock insuficiente para '{$inventario->nombre}' (ID producto: {$idProducto}). Disponible: {$stockActual}, solicitado: {$necesario}."
                );
            }
        }

        $nuevoStock = max(0, $stockActual + $delta);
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

    public function getDetalles(Request $request)
    {
        $user = $request->user() ?? auth('api')->user();
        $isAdmin = $user && strtolower(trim((string) ($user->role ?? ''))) === 'admin';

        if (!$isAdmin) {
            if (!$user || !Schema::hasTable('ventas') || !Schema::hasColumn('ventas', 'user_id')) {
                return response()->json([], 200);
            }

            $detalles = DetalleVenta::join('ventas', 'detalle_ventas.id_venta', '=', 'ventas.id')
                ->where('ventas.user_id', $user->id)
                ->select('detalle_ventas.*')
                ->orderBy('detalle_ventas.id_detalle', 'desc')
                ->get();

            return response()->json($detalles, 200);
        }

        $detalles = DetalleVenta::orderBy('id_detalle', 'desc')->get();
        return response()->json($detalles, 200);
    }

    public function getDetalleById(Request $request, $id)
    {
        $detalle = DetalleVenta::where('id_detalle', $id)->first();

        if (!$detalle) {
            return response()->json(['message' => 'Detalle de venta no encontrado'], 404);
        }

        $user = $request->user() ?? auth('api')->user();
        $isAdmin = $user && strtolower(trim((string) ($user->role ?? ''))) === 'admin';

        if (!$isAdmin && Schema::hasTable('ventas') && Schema::hasColumn('ventas', 'user_id')) {
            $esDuenio = DB::table('ventas')
                ->where('id', $detalle->id_venta)
                ->where('user_id', $user?->id)
                ->exists();

            if (!$esDuenio) {
                return response()->json(['message' => 'No tienes permiso para ver este detalle de venta'], 403);
            }
        }

        return response()->json($detalle, 200);
    }

    public function addDetalle(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'id_detalle'      => 'sometimes|integer|unique:detalle_ventas,id_detalle',
            'id_venta'        => 'required|integer',
            'id_producto'     => 'required|integer',
            'cantidad'        => 'required|integer|min:1',
            'precio_unitario' => 'required|numeric|min:0',
            'subtotal'        => 'nullable|numeric|min:0',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        try {
            $data = $validator->validated();
            if (!isset($data['subtotal'])) {
                $data['subtotal'] = (float) $data['cantidad'] * (float) $data['precio_unitario'];
            }

            $resultado = DB::transaction(function () use ($data) {
                $inventario = $this->ajustarStockProducto((int) $data['id_producto'], -((int) $data['cantidad']));
                $detalle = DetalleVenta::create($data);

                return [
                    'detalle'    => $detalle,
                    'inventario' => $inventario,
                ];
            });

            return response()->json([
                'message'    => 'Detalle de venta creado y stock descontado satisfactoriamente',
                'data'       => $resultado['detalle'],
                'inventario' => $resultado['inventario'],
            ], 201);
        } catch (\RuntimeException $e) {
            return response()->json([
                'message' => $e->getMessage(),
                'errors'  => ['cantidad' => [$e->getMessage()]],
            ], 422);
        }
    }

    public function updateDetalleById(Request $request, $id)
    {
        $detalle = DetalleVenta::where('id_detalle', $id)->first();
        if (!$detalle) {
            return response()->json(['message' => 'Detalle de venta no encontrado'], 404);
        }

        $validator = Validator::make($request->all(), [
            'id_venta'        => 'sometimes|integer',
            'id_producto'     => 'sometimes|integer',
            'cantidad'        => 'sometimes|integer|min:1',
            'precio_unitario' => 'sometimes|numeric|min:0',
            'subtotal'        => 'sometimes|numeric|min:0',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        try {
            $data = $validator->validated();

            DB::transaction(function () use ($detalle, $data) {
                $oldProductoId = (int) $detalle->id_producto;
                $oldCantidad   = (int) $detalle->cantidad;

                $newProductoId = isset($data['id_producto']) ? (int) $data['id_producto'] : $oldProductoId;
                $newCantidad   = isset($data['cantidad']) ? (int) $data['cantidad'] : $oldCantidad;

                if ($oldProductoId === $newProductoId) {
                    $diferencia = $newCantidad - $oldCantidad;
                    if ($diferencia !== 0) {
                        $this->ajustarStockProducto($newProductoId, -$diferencia);
                    }
                } else {
                    $this->ajustarStockProducto($oldProductoId, $oldCantidad);
                    $this->ajustarStockProducto($newProductoId, -$newCantidad);
                }

                if (!isset($data['subtotal']) && (isset($data['cantidad']) || isset($data['precio_unitario']))) {
                    $precio = isset($data['precio_unitario']) ? (float) $data['precio_unitario'] : (float) $detalle->precio_unitario;
                    $data['subtotal'] = $newCantidad * $precio;
                }

                $detalle->update($data);
            });

            return response()->json([
                'message' => 'Detalle de venta modificado satisfactoriamente',
                'data'    => $detalle->fresh(),
            ], 200);
        } catch (\RuntimeException $e) {
            return response()->json([
                'message' => $e->getMessage(),
                'errors'  => ['cantidad' => [$e->getMessage()]],
            ], 422);
        }
    }

    public function deleteDetalleById($id)
    {
        $detalle = DetalleVenta::where('id_detalle', $id)->first();

        if (!$detalle) {
            return response()->json(['message' => 'Detalle de venta no encontrado'], 404);
        }

        DB::transaction(function () use ($detalle) {
            $this->ajustarStockProducto((int) $detalle->id_producto, (int) $detalle->cantidad);
            $detalle->delete();
        });

        return response()->json(['message' => 'Detalle de venta eliminado y stock repuesto satisfactoriamente'], 200);
    }

    public function getDetallesVenta(Request $request) { return $this->getDetalles($request); }
    public function getDetalleVentaById(Request $request, $id) { return $this->getDetalleById($request, $id); }
    public function addDetalleVenta(Request $request) { return $this->addDetalle($request); }
    public function updateDetalleVentaById(Request $request, $id) { return $this->updateDetalleById($request, $id); }
    public function deleteDetalleVentaById($id) { return $this->deleteDetalleById($id); }
}
