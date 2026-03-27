<?php

namespace App\Http\Controllers;

use App\Models\Venta;
use App\Models\Product;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class VentaController extends Controller
{
    public function index()
    {
        return response()->json(Venta::orderBy('id', 'desc')->get());
    }

    public function show($id)
    {
        $venta = Venta::find($id);
        if (!$venta) return response()->json(['message' => 'No encontrada'], 404);
        return response()->json($venta);
    }

    public function store(Request $request)
    {
        $data = $request->all();
        if(isset($data['metodo_pago'])) $data['metodo_pago'] = strtolower($data['metodo_pago']);

        $validator = Validator::make($data, [
            'fecha'       => 'required|date',
            'total'       => 'required|numeric|min:0',
            'metodo_pago' => 'required|in:efectivo,tarjeta,transferencia',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        $venta = Venta::create($data);
        return response()->json(['message' => 'Venta creada', 'data' => $venta], 201);
    }

    public function update(Request $request, $id)
    {
        $venta = Venta::find($id);
        if (!$venta) return response()->json(['message' => 'No encontrada'], 404);

        $data = $request->all();
        if(isset($data['metodo_pago'])) $data['metodo_pago'] = strtolower($data['metodo_pago']);

        $validator = Validator::make($data, [
            'fecha'       => 'sometimes|date',
            'total'       => 'sometimes|numeric|min:0',
            'metodo_pago' => 'sometimes|in:efectivo,tarjeta,transferencia',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        $venta->update($data);
        return response()->json(['message' => 'Venta actualizada'], 200);
    }

    public function destroy($id)
    {
        $venta = Venta::find($id);
        if (!$venta) return response()->json(['message' => 'Error'], 404);
        $venta->delete();
        return response()->json(['message' => 'Eliminada'], 200);
    }

    /**
     * Stats para el Dashboard de React
     * GET /api/dashboard-stats
     */
    public function getDashboardData()
    {
        $totalVentas    = Venta::count();
        $totalProductos = Product::count();

        return response()->json([
            'ventas'    => $totalVentas,
            'productos' => $totalProductos,
        ]);
    }
}
