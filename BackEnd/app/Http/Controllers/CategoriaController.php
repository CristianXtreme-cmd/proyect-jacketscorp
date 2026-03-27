<?php

namespace App\Http\Controllers;

use App\Models\Categoria;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class CategoriaController extends Controller
{
    public function addCategoria(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'id_categoria' => 'required|integer|unique:categorias,id_categoria',
            'nombre'       => 'required|string|max:100',
            'descripcion'  => 'nullable|string',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        Categoria::create([
            'id_categoria' => $request->get('id_categoria'),
            'nombre'       => $request->get('nombre'),
            'descripcion'  => $request->get('descripcion'),
        ]);

        return response()->json(['message' => 'Categoría creada satisfactoriamente'], 201);
    }

    public function getCategorias()
    {
        $categorias = Categoria::all();

        if ($categorias->isEmpty()) {
            return response()->json(['message' => 'No hay categorías'], 404);
        }

        return response()->json($categorias);
    }

    public function getCategoriaById($id)
    {
        $categoria = Categoria::where('id_categoria', $id)->first();

        if (!$categoria) {
            return response()->json(['message' => 'Categoría no encontrada'], 404);
        }

        return response()->json($categoria, 200);
    }

    public function updateCategoriaById(Request $request, $id)
    {
        $categoria = Categoria::where('id_categoria', $id)->first();
        if (!$categoria) {
            return response()->json(['message' => 'Categoría no encontrada'], 404);
        }

        $validator = Validator::make($request->all(), [
            'nombre'      => 'sometimes|string|max:100',
            'descripcion' => 'sometimes|string',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        $categoria->update($request->only(['nombre','descripcion']));

        return response()->json(['message' => 'Categoría modificada satisfactoriamente'], 200);
    }

    public function deleteCategoriaById($id)
    {
        $categoria = Categoria::where('id_categoria', $id)->first();

        if (!$categoria) {
            return response()->json(['message' => 'Categoría no encontrada'], 404);
        }

        $categoria->delete();

        return response()->json(['message' => 'Categoría eliminada satisfactoriamente'], 200);
    }
}
