<?php

namespace App\Http\Controllers;

use App\Models\Cliente;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class ClienteController extends Controller
{
    // GET: Listar todos los clientes
    public function index()
    {
        $clientes = Cliente::all();
        return response()->json($clientes, 200);
    }

    // POST: Crear un nuevo cliente
    public function store(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'nombre'    => 'required|string|max:255',
            'telefono'  => 'required|string|max:20',
            'email'     => 'required|email|unique:clientes,email|max:255',
            'direccion' => 'required|string',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        $cliente = Cliente::create($request->all());

        return response()->json([
            'message' => 'Cliente creado correctamente',
            'data' => $cliente
        ], 201);
    }

    // GET: Ver un cliente específico
    public function show($id)
    {
        $cliente = Cliente::find($id); // Laravel busca por 'id' automáticamente

        if (!$cliente) {
            return response()->json(['message' => 'Cliente no encontrado'], 404);
        }

        return response()->json($cliente, 200);
    }

    // PUT: Actualizar cliente
    public function update(Request $request, $id)
    {
        $cliente = Cliente::find($id);

        if (!$cliente) {
            return response()->json(['message' => 'Cliente no encontrado'], 404);
        }

        $validator = Validator::make($request->all(), [
            'nombre'    => 'sometimes|string|max:255',
            'telefono'  => 'sometimes|string|max:20',
            'email'     => 'sometimes|email|unique:clientes,email,'.$id.'|max:255',
            'direccion' => 'sometimes|string',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        $cliente->update($request->all());

        return response()->json([
            'message' => 'Cliente actualizado correctamente',
            'data' => $cliente
        ], 200);
    }

    // DELETE: Eliminar cliente
    public function destroy($id)
    {
        $cliente = Cliente::find($id);

        if (!$cliente) {
            return response()->json(['message' => 'Cliente no encontrado'], 404);
        }

        $cliente->delete();

        return response()->json(['message' => 'Cliente eliminado correctamente'], 200);
    }
}