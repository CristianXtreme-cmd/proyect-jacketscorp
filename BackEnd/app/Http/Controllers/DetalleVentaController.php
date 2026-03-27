<?php

namespace App\Http\Controllers;

use App\Models\DetalleVenta;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class DetalleVentaController extends Controller
{
    public function addDetalleVenta(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'id_detalle'     => 'sometimes|integer|unique:detalle_ventas,id_detalle',
            'id_venta'       => 'required|integer',
            'id_producto'    => 'required|integer',
            'cantidad'       => 'required|integer|min:1',
            'precio_unitario'=> 'required|numeric',
            'subtotal'       => 'required|numeric',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        DetalleVenta::create($request->only([
            'id_detalle',
            'id_venta',
            'id_producto',
            'cantidad',
            'precio_unitario',
            'subtotal',
        ]));

        return response()->json(['message' => 'Detalle de venta creado satisfactoriamente'], 201);
    }

    public function getDetallesVenta()
    {
        $detalles = DetalleVenta::all();

        if ($detalles->isEmpty()) {
            return response()->json(['message' => 'No hay detalles de venta'], 404);
        }

        return response()->json($detalles);
    }

    public function getDetalleVentaById($id)
    {
        $detalle = DetalleVenta::where('id_detalle', $id)->first();

        if (!$detalle) {
            return response()->json(['message' => 'Detalle de venta no encontrado'], 404);
        }

        return response()->json($detalle, 200);
    }

    public function updateDetalleVentaById(Request $request, $id)
    {
        $detalle = DetalleVenta::where('id_detalle', $id)->first();
        if (!$detalle) {
            return response()->json(['message' => 'Detalle de venta no encontrado'], 404);
        }

        $validator = Validator::make($request->all(), [
            'id_venta'        => 'sometimes|integer',
            'id_producto'     => 'sometimes|integer',
            'cantidad'        => 'sometimes|integer|min:1',
            'precio_unitario' => 'sometimes|numeric',
            'subtotal'        => 'sometimes|numeric',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        $detalle->update($request->only([
            'id_venta',
            'id_producto',
            'cantidad',
            'precio_unitario',
            'subtotal',
        ]));

        return response()->json(['message' => 'Detalle de venta modificado satisfactoriamente'], 200);
    }

    public function deleteDetalleVentaById($id)
    {
        $detalle = DetalleVenta::where('id_detalle', $id)->first();

        if (!$detalle) {
            return response()->json(['message' => 'Detalle de venta no encontrado'], 404);
        }

        $detalle->delete();

        return response()->json(['message' => 'Detalle de venta eliminado satisfactoriamente'], 200);
    }
}
