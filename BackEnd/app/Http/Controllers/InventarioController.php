<?php

namespace App\Http\Controllers;

use App\Models\Inventario;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class InventarioController extends Controller
{
    public function addInventario(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'id_inventario' => 'sometimes|integer|unique:inventarios,id_inventario',
            'id_producto'   => 'required|integer',
            'cantidad'      => 'required|integer',
            'stock_minimo'  => 'required|integer',
            'nombre'        => 'required|string|max:255',
            'estado'        => 'required|string|max:50',
            'precio'        => 'required|numeric',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        Inventario::create($request->only([
            'id_inventario',
            'id_producto',
            'cantidad',
            'stock_minimo',
            'nombre',
            'estado',
            'precio'
        ]));

        return response()->json(['message' => 'Inventario creado satisfactoriamente'], 201);
    }

    public function getInventarios()
    {
        $inventarios = Inventario::all();

        if ($inventarios->isEmpty()) {
            return response()->json(['message' => 'No hay registros de inventario'], 404);
        }

        return response()->json($inventarios);
    }

    public function getInventarioById($id)
    {
        $inventario = Inventario::where('id_inventario', $id)->first();

        if (!$inventario) {
            return response()->json(['message' => 'Inventario no encontrado'], 404);
        }

        return response()->json($inventario, 200);
    }

    public function updateInventarioById(Request $request, $id)
    {
        $inventario = Inventario::where('id_inventario', $id)->first();
        if (!$inventario) {
            return response()->json(['message' => 'Inventario no encontrado'], 404);
        }

        $validator = Validator::make($request->all(), [
            'id_producto'  => 'sometimes|integer',
            'cantidad'     => 'sometimes|integer',
            'stock_minimo' => 'sometimes|integer',
            'nombre'       => 'sometimes|string|max:255',
            'estado'       => 'sometimes|string|max:50',
            'precio'       => 'sometimes|numeric',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        $inventario->update($request->only([
            'id_producto',
            'cantidad',
            'stock_minimo',
            'nombre',
            'estado',
            'precio'
        ]));

        return response()->json(['message' => 'Inventario modificado satisfactoriamente'], 200);
    }

    public function deleteInventarioById($id)
    {
        $inventario = Inventario::where('id_inventario', $id)->first();

        if (!$inventario) {
            return response()->json(['message' => 'Inventario no encontrado'], 404);
        }

        $inventario->delete();

        return response()->json(['message' => 'Inventario eliminado satisfactoriamente'], 200);
    }
}
