<?php

namespace App\Http\Controllers;

use App\Models\Inventario;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Validator;

class InventarioController extends Controller
{
    private function calcularEstado(int $cantidad, int $stockMinimo): string
    {
        if ($cantidad <= 0) {
            return 'Agotado';
        }
        if ($cantidad <= $stockMinimo) {
            return 'Stock Bajo';
        }
        return 'Disponible';
    }

    public function getInventarios()
    {
        $inventarios = Inventario::orderBy('id_inventario', 'desc')->get();
        return response()->json($inventarios, 200);
    }

    public function getInventarioById($id)
    {
        $inventario = Inventario::where('id_inventario', $id)->first();

        if (!$inventario) {
            return response()->json(['message' => 'Inventario no encontrado'], 404);
        }

        return response()->json($inventario, 200);
    }

    public function addInventario(Request $request)
    {
        $productoRule = Schema::hasTable('products')
            ? 'required|integer|min:1|exists:products,id'
            : 'required|integer|min:1';

        $validator = Validator::make($request->all(), [
            'id_producto'  => $productoRule,
            'nombre'       => 'required|string|max:255',
            'cantidad'     => 'required|integer|min:0',
            'stock_minimo' => 'required|integer|min:0',
            'estado'       => 'nullable|string|max:50',
            'precio'       => 'required|numeric|min:0',
        ], [
            'id_producto.exists' => 'El id_producto seleccionado no existe en la tabla de productos.',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'message' => 'Error de validación',
                'errors'  => $validator->errors()
            ], 422);
        }

        $data = $validator->validated();
        $data['estado'] = $this->calcularEstado((int) $data['cantidad'], (int) $data['stock_minimo']);

        $inventario = Inventario::create($data);

        return response()->json([
            'message' => 'Inventario creado satisfactoriamente',
            'data'    => $inventario
        ], 201);
    }

    public function updateInventarioById(Request $request, $id)
    {
        $inventario = Inventario::where('id_inventario', $id)->first();

        if (!$inventario) {
            return response()->json(['message' => 'Inventario no encontrado'], 404);
        }

        $productoRule = Schema::hasTable('products')
            ? 'sometimes|integer|min:1|exists:products,id'
            : 'sometimes|integer|min:1';

        $validator = Validator::make($request->all(), [
            'id_producto'  => $productoRule,
            'nombre'       => 'sometimes|string|max:255',
            'cantidad'     => 'sometimes|integer|min:0',
            'stock_minimo' => 'sometimes|integer|min:0',
            'estado'       => 'sometimes|nullable|string|max:50',
            'precio'       => 'sometimes|numeric|min:0',
        ], [
            'id_producto.exists' => 'El id_producto seleccionado no existe en la tabla de productos.',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'message' => 'Error de validación',
                'errors'  => $validator->errors()
            ], 422);
        }

        $data = $validator->validated();
        $cantidadFinal = isset($data['cantidad']) ? (int) $data['cantidad'] : (int) $inventario->cantidad;
        $minimoFinal   = isset($data['stock_minimo']) ? (int) $data['stock_minimo'] : (int) ($inventario->stock_minimo ?? 0);

        $data['estado'] = $this->calcularEstado($cantidadFinal, $minimoFinal);

        $inventario->update($data);

        return response()->json([
            'message' => 'Inventario modificado satisfactoriamente',
            'data'    => $inventario->fresh()
        ], 200);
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
