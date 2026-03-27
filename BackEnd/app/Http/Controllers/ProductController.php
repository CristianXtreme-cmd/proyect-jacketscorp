<?php

namespace App\Http\Controllers;

use App\Models\Product;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class ProductController extends Controller
{
    /**
     * Obtener todos los productos (Lectura pública)
     */
    public function getProducts()
    {
        $products = Product::all();
        return response()->json($products, 200);
    }

    /**
     * Obtener un producto por ID
     */
    public function getProductById($id)
    {
        $product = Product::find($id);

        if (!$product) {
            return response()->json(['message' => 'Producto no encontrado'], 404);
        }

        return response()->json($product, 200);
    }

    /**
     * Crear nuevo producto
     */
    public function addProduct(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'nombre'      => 'required|string|max:255',
            'talla'       => 'nullable|string|max:10',
            'color'       => 'nullable|string|max:50',
            'precio'      => 'required|numeric|min:0',
            'costo'       => 'nullable|numeric|min:0',
            'descripcion' => 'nullable|string',
            'imagen'      => 'nullable|string|url|max:2048', // ← Acepta URL como texto
        ]);

        if ($validator->fails()) {
            return response()->json([
                'message' => 'Error de validación',
                'errors' => $validator->errors()
            ], 422);
        }

        $product = Product::create($validator->validated());

        return response()->json([
            'message' => 'Producto creado satisfactoriamente',
            'data' => $product
        ], 201);
    }

    /**
     * Actualizar producto por ID
     */
    public function updateProductoById(Request $request, $id)
    {
        $product = Product::find($id);

        if (!$product) {
            return response()->json(['message' => 'Producto no encontrado'], 404);
        }

        $validator = Validator::make($request->all(), [
            'nombre'      => 'sometimes|string|max:255',
            'talla'       => 'sometimes|nullable|string|max:10',
            'color'       => 'sometimes|nullable|string|max:50',
            'precio'      => 'sometimes|numeric|min:0',
            'costo'       => 'sometimes|nullable|numeric|min:0',
            'descripcion' => 'sometimes|nullable|string',
            'imagen'      => 'sometimes|nullable|string|url|max:2048', // ← Acepta URL como texto
        ]);

        if ($validator->fails()) {
            return response()->json([
                'message' => 'Error de validación',
                'errors' => $validator->errors()
            ], 422);
        }

        $product->update($validator->validated());

        return response()->json([
            'message' => 'Producto modificado satisfactoriamente',
            'data' => $product
        ], 200);
    }

    /**
     * Eliminar producto por ID
     */
    public function deleteProductById($id)
    {
        $product = Product::find($id);

        if (!$product) {
            return response()->json(['message' => 'Producto no encontrado'], 404);
        }

        $product->delete();

        return response()->json(['message' => 'Producto eliminado satisfactoriamente'], 200);
    }
}