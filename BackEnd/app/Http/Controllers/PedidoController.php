<?php

namespace App\Http\Controllers;

use App\Models\Pedido; // Asegúrate de tener el modelo Pedido creado
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class PedidoController extends Controller
{
    /**
     * Obtener todos los pedidos
     */
    public function getPedidos()
    {
        $pedidos = Pedido::all();
        return response()->json($pedidos, 200);
    }

    /**
     * Obtener un pedido por ID
     */
    public function getPedidoById($id)
    {
        $pedido = Pedido::find($id);

        if (!$pedido) {
            return response()->json(['message' => 'Pedido no encontrado'], 404);
        }

        return response()->json($pedido, 200);
    }

    /**
     * Crear nuevo pedido
     */
    public function addPedido(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'nombre_producto' => 'required|string|max:255',
            'talla'           => 'nullable|string|max:10',
            'color'           => 'nullable|string|max:50',
            'cantidad'        => 'required|integer|min:1',
            'nombre_cliente'  => 'required|string|max:255',
            'telefono'        => 'required|string|max:20',
            'direccion'       => 'required|string|max:500',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'message' => 'Error de validación',
                'errors' => $validator->errors()
            ], 422);
        }

        $pedido = Pedido::create($validator->validated());

        return response()->json([
            'message' => 'Pedido creado satisfactoriamente',
            'data' => $pedido
        ], 201);
    }

    /**
     * Actualizar pedido por ID
     */
    public function updatePedidoById(Request $request, $id)
    {
        $pedido = Pedido::find($id);

        if (!$pedido) {
            return response()->json(['message' => 'Pedido no encontrado'], 404);
        }

        $validator = Validator::make($request->all(), [
            'nombre_producto' => 'sometimes|string|max:255',
            'talla'           => 'sometimes|nullable|string|max:10',
            'color'           => 'sometimes|nullable|string|max:50',
            'cantidad'        => 'sometimes|integer|min:1',
            'nombre_cliente'  => 'sometimes|string|max:255',
            'telefono'        => 'sometimes|string|max:20',
            'direccion'       => 'sometimes|string|max:500',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'message' => 'Error de validación',
                'errors' => $validator->errors()
            ], 422);
        }

        $pedido->update($validator->validated());

        return response()->json([
            'message' => 'Pedido modificado satisfactoriamente',
            'data' => $pedido
        ], 200);
    }

    /**
     * Eliminar pedido por ID
     */
    public function deletePedidoById($id)
    {
        $pedido = Pedido::find($id);

        if (!$pedido) {
            return response()->json(['message' => 'Pedido no encontrado'], 404);
        }

        $pedido->delete();

        return response()->json(['message' => 'Pedido eliminado satisfactoriamente'], 200);
    }
}
