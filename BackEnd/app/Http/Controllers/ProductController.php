<?php

namespace App\Http\Controllers;

use App\Models\Inventario;
use App\Models\Product;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\Validator;

class ProductController extends Controller
{
    private function extractUploadedImage(Request $request)
    {
        if ($request->hasFile('imagen')) {
            return $request->file('imagen');
        }
        if ($request->hasFile('imagen_archivo')) {
            return $request->file('imagen_archivo');
        }
        return null;
    }

    private function storeProductImage($file): string
    {
        $path = $file->store('productos', 'public');
        return '/api/storage-file/' . ltrim($path, '/');
    }

    private function deleteLocalImageIfExists(?string $imagenUrl): void
    {
        if (!$imagenUrl || trim($imagenUrl) === '') {
            return;
        }

        $trimmed = trim($imagenUrl);

        // Soporta rutas servidas vía /api/storage-file/productos/... o /storage/productos/...
        if (
            preg_match('#/(?:api/)?storage(?:-file)?/(productos/.+)$#', $trimmed, $matches)
        ) {
            $relativePath = $matches[1];
            if (Storage::disk('public')->exists($relativePath)) {
                Storage::disk('public')->delete($relativePath);
            }
        }
    }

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
     * Crear nuevo producto y asegurar su registro base en inventario
     */
    public function addProduct(Request $request)
    {
        $uploadedFile = $this->extractUploadedImage($request);
        $input = $request->all();

        // Evita que un UploadedFile falle en la regla string si no se limpia
        if ($uploadedFile) {
            unset($input['imagen']);
        }

        $rules = [
            'nombre'       => 'required|string|max:255',
            'tipo_prenda'  => 'nullable|string|max:60',
            'talla'        => 'nullable|string|max:10',
            'color'        => 'nullable|string|max:50',
            'precio'       => 'required|numeric|min:0',
            'costo'        => 'nullable|numeric|min:0',
            'stock'        => 'nullable|integer|min:0',
            'cantidad'     => 'nullable|integer|min:0',
            'stock_minimo' => 'nullable|integer|min:0',
            'descripcion'  => 'nullable|string',
            'imagen'       => 'nullable|string|max:2048',
        ];

        if ($uploadedFile) {
            $rules['imagen_file'] = 'required|image|mimes:jpg,jpeg,png,webp,gif|max:5120';
            $input['imagen_file'] = $uploadedFile;
        }

        $validator = Validator::make($input, $rules);

        if ($validator->fails()) {
            return response()->json([
                'message' => 'Error de validación',
                'errors'  => $validator->errors()
            ], 422);
        }

        $data = $validator->validated();
        unset($data['imagen_file']);

        $stockInicial = (int) ($data['cantidad'] ?? $data['stock'] ?? 0);
        $stockMinimo  = (int) ($data['stock_minimo'] ?? 5);
        unset($data['stock'], $data['cantidad'], $data['stock_minimo']);

        if (array_key_exists('tipo_prenda', $data)) {
            $data['tipo_prenda'] = trim((string) ($data['tipo_prenda'] ?? '')) ?: null;
        }

        if (!Schema::hasColumn('products', 'tipo_prenda')) {
            unset($data['tipo_prenda']);
        }

        if ($uploadedFile) {
            $data['imagen'] = $this->storeProductImage($uploadedFile);
        } elseif (isset($data['imagen'])) {
            $data['imagen'] = trim((string) $data['imagen']) ?: null;
        }

        $product = DB::transaction(function () use ($data, $request, $stockInicial, $stockMinimo) {
            $created = Product::create($data);

            if (Schema::hasColumn('products', 'tipo_prenda')) {
                $created->tipo_prenda = $request->input('tipo_prenda')
                    ? trim((string) $request->input('tipo_prenda'))
                    : $created->tipo_prenda;
                $created->save();
            }

            if (Schema::hasTable('inventarios')) {
                $estadoInicial = $stockInicial <= 0
                    ? 'Agotado'
                    : ($stockInicial <= $stockMinimo ? 'Stock Bajo' : 'Disponible');

                $existeInventario = Inventario::where('id_producto', $created->id)->first();
                if (!$existeInventario) {
                    $payloadInventario = [
                        'id_producto'  => $created->id,
                        'nombre'       => $created->nombre,
                        'cantidad'     => $stockInicial,
                        'stock_minimo' => $stockMinimo,
                        'estado'       => $estadoInicial,
                        'precio'       => $created->precio,
                    ];

                    $filtrados = array_filter(
                        $payloadInventario,
                        fn($key) => Schema::hasColumn('inventarios', $key),
                        ARRAY_FILTER_USE_KEY
                    );

                    Inventario::create($filtrados);
                } else {
                    $updateInventario = array_filter([
                        'nombre'       => $created->nombre,
                        'cantidad'     => $stockInicial,
                        'stock_minimo' => $stockMinimo,
                        'estado'       => $estadoInicial,
                        'precio'       => $created->precio,
                    ], fn($key) => Schema::hasColumn('inventarios', $key), ARRAY_FILTER_USE_KEY);

                    $existeInventario->update($updateInventario);
                }
            }

            return $created->fresh();
        });

        return response()->json([
            'message' => 'Producto creado satisfactoriamente',
            'data'    => $product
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

        $uploadedFile = $this->extractUploadedImage($request);
        $input = $request->all();

        if ($uploadedFile) {
            unset($input['imagen']);
        }

        $rules = [
            'nombre'      => 'sometimes|string|max:255',
            'tipo_prenda' => 'sometimes|nullable|string|max:60',
            'talla'       => 'sometimes|nullable|string|max:10',
            'color'       => 'sometimes|nullable|string|max:50',
            'precio'      => 'sometimes|numeric|min:0',
            'costo'       => 'sometimes|nullable|numeric|min:0',
            'descripcion' => 'sometimes|nullable|string',
            'imagen'      => 'sometimes|nullable|string|max:2048',
        ];

        if ($uploadedFile) {
            $rules['imagen_file'] = 'required|image|mimes:jpg,jpeg,png,webp,gif|max:5120';
            $input['imagen_file'] = $uploadedFile;
        }

        $validator = Validator::make($input, $rules);

        if ($validator->fails()) {
            return response()->json([
                'message' => 'Error de validación',
                'errors'  => $validator->errors()
            ], 422);
        }

        $data = $validator->validated();
        unset($data['imagen_file']);

        if (array_key_exists('tipo_prenda', $data)) {
            $data['tipo_prenda'] = trim((string) ($data['tipo_prenda'] ?? '')) ?: null;
        }

        if (!Schema::hasColumn('products', 'tipo_prenda')) {
            unset($data['tipo_prenda']);
        }

        $imagenAnterior = $product->imagen;

        if ($uploadedFile) {
            $data['imagen'] = $this->storeProductImage($uploadedFile);
            $this->deleteLocalImageIfExists($imagenAnterior);
        } elseif (array_key_exists('imagen', $data)) {
            $nuevaImagen = trim((string) ($data['imagen'] ?? '')) ?: null;
            $data['imagen'] = $nuevaImagen;
            if ($imagenAnterior && $imagenAnterior !== $nuevaImagen) {
                $this->deleteLocalImageIfExists($imagenAnterior);
            }
        }

        $product->update($data);

        if (Schema::hasColumn('products', 'tipo_prenda') && $request->has('tipo_prenda')) {
            $product->tipo_prenda = $request->input('tipo_prenda')
                ? trim((string) $request->input('tipo_prenda'))
                : null;
            $product->save();
        }

        return response()->json([
            'message' => 'Producto modificado satisfactoriamente',
            'data'    => $product->fresh()
        ], 200);
    }

    /**
     * Eliminar producto por ID y limpiar su registro de inventario
     */
    public function deleteProductById($id)
    {
        $product = Product::find($id);

        if (!$product) {
            return response()->json(['message' => 'Producto no encontrado'], 404);
        }

        $imagenAnterior = $product->imagen;

        DB::transaction(function () use ($product, $id) {
            if (Schema::hasTable('inventarios')) {
                Inventario::where('id_producto', $id)->delete();
            }

            $product->delete();
        });

        $this->deleteLocalImageIfExists($imagenAnterior);

        return response()->json(['message' => 'Producto eliminado satisfactoriamente'], 200);
    }
}
