<?php

namespace App\Http\Controllers;

use App\Models\Cliente;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class ClienteController extends Controller
{
    private function isAdmin(Request $request): bool
    {
        $user = $request->user() ?? auth('api')->user();
        return $user && strtolower(trim((string) ($user->role ?? ''))) === 'admin';
    }

    // GET: Listar todos los clientes (solo admin)
    public function index(Request $request)
    {
        if (!$this->isAdmin($request)) {
            return response()->json(['message' => 'Forbidden: admin access required'], 403);
        }

        $clientes = Cliente::orderBy('id', 'desc')->get();
        return response()->json($clientes, 200);
    }

    // GET: Alias de consulta
    public function getClientes(Request $request)
    {
        return $this->index($request);
    }

    // POST: Crear un nuevo cliente
    public function store(Request $request)
    {
        if (!$this->isAdmin($request)) {
            return response()->json(['message' => 'Forbidden: admin access required'], 403);
        }

        $validator = Validator::make($request->all(), [
            'nombre'    => 'required|string|max:255',
            'telefono'  => 'required|string|max:20',
            'email'     => 'required|email|unique:clientes,email|max:255',
            'direccion' => 'required|string|max:500',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        $cliente = Cliente::create($validator->validated());

        return response()->json([
            'message' => 'Cliente creado correctamente',
            'data'    => $cliente
        ], 201);
    }

    // GET: Ver un cliente específico
    public function show(Request $request, $id)
    {
        if (!$this->isAdmin($request)) {
            return response()->json(['message' => 'Forbidden: admin access required'], 403);
        }

        $cliente = Cliente::find($id);

        if (!$cliente) {
            return response()->json(['message' => 'Cliente no encontrado'], 404);
        }

        return response()->json($cliente, 200);
    }

    // PUT: Actualizar cliente
    public function update(Request $request, $id)
    {
        if (!$this->isAdmin($request)) {
            return response()->json(['message' => 'Forbidden: admin access required'], 403);
        }

        $cliente = Cliente::find($id);

        if (!$cliente) {
            return response()->json(['message' => 'Cliente no encontrado'], 404);
        }

        $validator = Validator::make($request->all(), [
            'nombre'    => 'sometimes|string|max:255',
            'telefono'  => 'sometimes|string|max:20',
            'email'     => 'sometimes|email|unique:clientes,email,' . $id . '|max:255',
            'direccion' => 'sometimes|string|max:500',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        $cliente->update($validator->validated());

        return response()->json([
            'message' => 'Cliente actualizado correctamente',
            'data'    => $cliente
        ], 200);
    }

    // DELETE: Eliminar cliente
    public function destroy(Request $request, $id)
    {
        if (!$this->isAdmin($request)) {
            return response()->json(['message' => 'Forbidden: admin access required'], 403);
        }

        $cliente = Cliente::find($id);

        if (!$cliente) {
            return response()->json(['message' => 'Cliente no encontrado'], 404);
        }

        $cliente->delete();

        return response()->json(['message' => 'Cliente eliminado correctamente'], 200);
    }
}
