<?php

namespace App\Http\Controllers;

use App\Models\Product;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class ProductController extends Controller
{
    public function addProduct(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'name' => 'required|string|min:10|max:100',
            'price' => 'required|numeric',
        ]);

        if($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        Product::create([
            'name' => $request->get('name'),
            'price' => $request->get('price'),
        ]);

        return response()->json(['message' => 'Producto creado satisfactoriamente'], 201);
    }

    public function getProducts()
    {
        $product = Product::all();

        if($product->isEmpty()) {
            return response()->json(['message' => 'Producto no encontrado'], 404);
        }

        return response()->json($product);
    }

    public function getProductById($id)
    {
        $product = Product::find($id);

        if(!$product) {
            return response()->json(['message' => 'Producto no encontrado'], 404);
        }

        return response()->json($product, 200);
    }

    public function updateProductoById(Request $request,$id)
    {
        $product = Product::find($id);
        if(!$product) {
            return response()->json(['message' => 'Producto no encontrado'], 404);
        }
        $validator = Validator::make($request->all(), [
            'name' => 'sometimes|string|min:10|max:100',
            'price' => 'sometimes|numeric',
        ]);
        
        if($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }
        if($request->has('name')) {
            $product->name = $request->get('name');
        }
        if($request->has('price')) {
            $product->price = $request->get('price');
        }

        $product->update();

        return response()->json(['message' =>'Producto Modificado Satisfactoriamente'], 200);
    }

    public function deleteProductById($id) {
        $product = Product::find($id);

        if(!$product) {
            return response()->json(['message' => 'Producto no encontrado'], 404);
        }

        $product->delete();

        return response()->json(['message' =>'Producto Eliminado Satisfactoriamente'], 200);
    }
}
