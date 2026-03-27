<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Support\Facades\DB;
use App\Models\Venta;
use App\Models\DetalleVenta;
use App\Models\Inventario;

class ReportController extends Controller
{
    public function getDashboardStats()
    {
        try {
            // 1. Ingresos totales (Asegúrate que la columna se llame 'total')
            $totalIngresos = Venta::sum('total');

            // 2. Stock crítico (Usando nombres de tu imagen: 'cantidad' y 'stock_minimo')
            $stockCritico = Inventario::whereColumn('cantidad', '<=', 'stock_minimo')->count();

            // 3. Ventas por mes
            $ventasMensuales = Venta::select(
                DB::raw("DATE_FORMAT(fecha, '%M') as mes"),
                DB::raw("SUM(total) as total")
            )
            ->groupBy('mes')
            ->orderBy(DB::raw("MIN(fecha)"), 'asc')
            ->get();

            // 4. Top productos (OJO: Aquí unimos con 'products' como está en tu diagrama)
            $topProductos = DB::table('detalle_ventas')
                ->join('products', 'detalle_ventas.id_producto', '=', 'products.id')
                ->select('products.nombre', DB::raw('SUM(detalle_ventas.cantidad) as total_vendido'))
                ->groupBy('products.id', 'products.nombre')
                ->orderBy('total_vendido', 'desc')
                ->take(5)
                ->get();

            return response()->json([
                'success' => true,
                'data' => [
                    'total_ingresos' => $totalIngresos ?? 0,
                    'stock_critico_count' => $stockCritico ?? 0,
                    'ventas_mensuales' => $ventasMensuales,
                    'top_productos' => $topProductos
                ]
            ]);

        } catch (\Exception $e) {
            // Esto nos dirá el error real en la respuesta de red
            return response()->json([
                'success' => false,
                'message' => $e->getMessage(),
                'line' => $e->getLine()
            ], 500);
        }
    }
}