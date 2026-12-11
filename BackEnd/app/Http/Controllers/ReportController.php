<?php

namespace App\Http\Controllers;

use App\Models\Inventario;
use App\Models\Venta;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

class ReportController extends Controller
{
    private array $mesesCortos = [
        1 => 'Ene', 2 => 'Feb', 3 => 'Mar', 4 => 'Abr',
        5 => 'May', 6 => 'Jun', 7 => 'Jul', 8 => 'Ago',
        9 => 'Sep', 10 => 'Oct', 11 => 'Nov', 12 => 'Dic',
    ];

    private function esAdmin(Request $request): bool
    {
        $user = $request->user() ?? auth('api')->user();
        return $user && strtolower(trim((string) ($user->role ?? ''))) === 'admin';
    }

    private function detectarColumnaFecha(string $tabla, array $preferidas = []): ?string
    {
        if (!Schema::hasTable($tabla)) {
            return null;
        }

        $columnas = Schema::getColumnListing($tabla);

        foreach ($preferidas as $col) {
            if (in_array($col, $columnas, true)) {
                return $col;
            }
        }

        foreach ($columnas as $col) {
            $lower = strtolower($col);
            if (str_contains($lower, 'fecha') || str_ends_with($lower, '_at') || str_contains($lower, 'date')) {
                return $col;
            }
        }

        return null;
    }

    private function obtenerResumenPedidos(): array
    {
        if (!Schema::hasTable('pedidos')) {
            return [
                'total'      => 0,
                'entregados' => 0,
                'pendientes' => 0,
                'cancelados' => 0,
            ];
        }

        $total = (int) DB::table('pedidos')->count();

        if (!Schema::hasColumn('pedidos', 'estado')) {
            return [
                'total'      => $total,
                'entregados' => 0,
                'pendientes' => $total,
                'cancelados' => 0,
            ];
        }

        $entregados = (int) DB::table('pedidos')
            ->where(function ($q) {
                $q->whereRaw("LOWER(estado) LIKE '%entregad%'")
                  ->orWhereRaw("LOWER(estado) LIKE '%completad%'")
                  ->orWhereRaw("LOWER(estado) LIKE '%confirmad%'");
            })
            ->count();

        $cancelados = (int) DB::table('pedidos')
            ->whereRaw("LOWER(estado) LIKE '%cancel%'")
            ->count();

        $pendientes = max(0, $total - $entregados - $cancelados);

        return [
            'total'      => $total,
            'entregados' => $entregados,
            'pendientes' => $pendientes,
            'cancelados' => $cancelados,
        ];
    }

    private function obtenerResumenDevoluciones(): array
    {
        if (!Schema::hasTable('devoluciones')) {
            return [
                'total'      => 0,
                'pendientes' => 0,
                'aprobadas'  => 0,
                'rechazadas' => 0,
            ];
        }

        $total = (int) DB::table('devoluciones')->count();

        if (!Schema::hasColumn('devoluciones', 'estado')) {
            return [
                'total'      => $total,
                'pendientes' => $total,
                'aprobadas'  => 0,
                'rechazadas' => 0,
            ];
        }

        $pendientes = (int) DB::table('devoluciones')
            ->whereRaw("LOWER(estado) LIKE '%pendient%'")
            ->count();

        $aprobadas = (int) DB::table('devoluciones')
            ->where(function ($q) {
                $q->whereRaw("LOWER(estado) LIKE '%aprobad%'")
                  ->orWhereRaw("LOWER(estado) LIKE '%aceptad%'")
                  ->orWhereRaw("LOWER(estado) LIKE '%completad%'");
            })
            ->count();

        $rechazadas = (int) DB::table('devoluciones')
            ->whereRaw("LOWER(estado) LIKE '%rechaz%'")
            ->count();

        return [
            'total'      => $total,
            'pendientes' => $pendientes,
            'aprobadas'  => $aprobadas,
            'rechazadas' => $rechazadas,
        ];
    }

    private function obtenerResumenCitas(): array
    {
        if (!Schema::hasTable('citas')) {
            return [
                'total'       => 0,
                'pendientes'  => 0,
                'confirmadas' => 0,
                'completadas' => 0,
                'canceladas'  => 0,
            ];
        }

        $total = (int) DB::table('citas')->count();

        if (!Schema::hasColumn('citas', 'estado')) {
            return [
                'total'       => $total,
                'pendientes'  => $total,
                'confirmadas' => 0,
                'completadas' => 0,
                'canceladas'  => 0,
            ];
        }

        $confirmadas = (int) DB::table('citas')
            ->whereRaw("LOWER(estado) LIKE 'confirm%'")
            ->count();

        $completadas = (int) DB::table('citas')
            ->whereRaw("LOWER(estado) LIKE 'complet%'")
            ->count();

        $canceladas = (int) DB::table('citas')
            ->whereRaw("LOWER(estado) LIKE 'cancel%'")
            ->count();

        $pendientes = max(0, $total - $confirmadas - $completadas - $canceladas);

        return [
            'total'       => $total,
            'pendientes'  => $pendientes,
            'confirmadas' => $confirmadas,
            'completadas' => $completadas,
            'canceladas'  => $canceladas,
        ];
    }

    public function getAdminDashboardStats(Request $request)
    {
        if (!$this->esAdmin($request)) {
            return response()->json([
                'success' => false,
                'message' => 'Forbidden: admin access required',
            ], 403);
        }

        try {
            $totalIngresos = Schema::hasTable('ventas') && Schema::hasColumn('ventas', 'total')
                ? (float) Venta::sum('total')
                : 0.0;

            $totalVentasCount = Schema::hasTable('ventas')
                ? (int) Venta::count()
                : 0;

            $stockCritico = 0;
            $productosStock = [];

            if (Schema::hasTable('inventarios')) {
                $tieneMinimo = Schema::hasColumn('inventarios', 'stock_minimo');
                $tieneEstado = Schema::hasColumn('inventarios', 'estado');
                $tienePrecio = Schema::hasColumn('inventarios', 'precio');

                if ($tieneMinimo && Schema::hasColumn('inventarios', 'cantidad')) {
                    $stockCritico = (int) Inventario::whereColumn('cantidad', '<=', 'stock_minimo')->count();
                }

                $filasInv = Inventario::orderBy('cantidad', 'asc')->take(12)->get();
                foreach ($filasInv as $inv) {
                    $cant = (int) ($inv->cantidad ?? 0);
                    $min = $tieneMinimo ? (int) ($inv->stock_minimo ?? 0) : 5;
                    $estado = $tieneEstado && !empty($inv->estado)
                        ? $inv->estado
                        : ($cant <= 0 ? 'Agotado' : ($cant <= $min ? 'Stock Bajo' : 'Disponible'));

                    $productosStock[] = [
                        'id'           => $inv->id_inventario ?? $inv->id,
                        'id_producto'  => $inv->id_producto ?? null,
                        'nombre'       => $inv->nombre ?? 'Ítem sin nombre',
                        'stock'        => $cant,
                        'stock_minimo' => $min,
                        'precio'       => $tienePrecio ? (float) ($inv->precio ?? 0) : 0,
                        'estado'       => $estado,
                    ];
                }
            }

            $ventasMensuales = [];
            $colFechaVentas = $this->detectarColumnaFecha('ventas', ['fecha', 'fecha_venta', 'created_at']);
            if ($colFechaVentas && Schema::hasColumn('ventas', 'total')) {
                $ventasRaw = Venta::select(
                    DB::raw("MONTH({$colFechaVentas}) as mes_num"),
                    DB::raw('SUM(total) as total'),
                    DB::raw('COUNT(*) as cantidad_ventas')
                )
                    ->whereNotNull($colFechaVentas)
                    ->groupBy(DB::raw("MONTH({$colFechaVentas})"))
                    ->orderBy('mes_num', 'asc')
                    ->get();

                foreach ($this->mesesCortos as $num => $nombreMes) {
                    $fila = $ventasRaw->firstWhere('mes_num', $num);
                    $ventasMensuales[] = [
                        'mes'             => $nombreMes,
                        'total'           => $fila ? (float) $fila->total : 0,
                        'cantidad_ventas' => $fila ? (int) $fila->cantidad_ventas : 0,
                    ];
                }
            }

            $topProductos = [];
            if (Schema::hasTable('detalle_ventas') && Schema::hasTable('products')) {
                $colSubtotal = Schema::hasColumn('detalle_ventas', 'subtotal')
                    ? DB::raw('SUM(detalle_ventas.subtotal) as ingresos_generados')
                    : DB::raw('SUM(detalle_ventas.cantidad * products.precio) as ingresos_generados');

                $topProductos = DB::table('detalle_ventas')
                    ->join('products', 'detalle_ventas.id_producto', '=', 'products.id')
                    ->select(
                        'products.id',
                        'products.nombre',
                        DB::raw('SUM(detalle_ventas.cantidad) as total_vendido'),
                        $colSubtotal
                    )
                    ->groupBy('products.id', 'products.nombre')
                    ->orderByDesc('total_vendido')
                    ->take(6)
                    ->get();
            }

            $pedidosMensuales = [];
            if (Schema::hasTable('pedidos')) {
                $colFechaPedidos = $this->detectarColumnaFecha('pedidos', ['fecha', 'fecha_pedido', 'created_at']);
                if ($colFechaPedidos) {
                    $pedidosRaw = DB::table('pedidos')
                        ->select(
                            DB::raw("MONTH({$colFechaPedidos}) as mes_num"),
                            DB::raw('COUNT(*) as pedidos')
                        )
                        ->whereNotNull($colFechaPedidos)
                        ->groupBy(DB::raw("MONTH({$colFechaPedidos})"))
                        ->get();

                    foreach ($this->mesesCortos as $num => $nombreMes) {
                        $fila = $pedidosRaw->firstWhere('mes_num', $num);
                        $pedidosMensuales[] = [
                            'mes'     => $nombreMes,
                            'pedidos' => $fila ? (int) $fila->pedidos : 0,
                        ];
                    }
                }
            }

            $clientesMensuales = [];
            if (Schema::hasTable('clientes')) {
                $colFechaClientes = $this->detectarColumnaFecha('clientes', ['fecha_registro', 'fecha', 'created_at']);
                if ($colFechaClientes) {
                    $clientesRaw = DB::table('clientes')
                        ->select(
                            DB::raw("MONTH({$colFechaClientes}) as mes_num"),
                            DB::raw('COUNT(*) as total_clientes')
                        )
                        ->whereNotNull($colFechaClientes)
                        ->groupBy(DB::raw("MONTH({$colFechaClientes})"))
                        ->get();

                    $totalClientes = max(1, (int) $clientesRaw->sum('total_clientes'));
                    foreach ($this->mesesCortos as $num => $nombreMes) {
                        $fila = $clientesRaw->firstWhere('mes_num', $num);
                        $cantCli = $fila ? (int) $fila->total_clientes : 0;
                        $clientesMensuales[] = [
                            'mes'        => $nombreMes,
                            'cantidad'   => $cantCli,
                            'porcentaje' => round(($cantCli / $totalClientes) * 100, 1),
                        ];
                    }
                }
            }

            $pedidosResumen = $this->obtenerResumenPedidos();
            $devolucionesResumen = $this->obtenerResumenDevoluciones();
            $citasResumen = $this->obtenerResumenCitas();

            return response()->json([
                'success' => true,
                'data' => [
                    'total_ingresos'       => $totalIngresos,
                    'total_ventas_count'   => $totalVentasCount,
                    'stock_critico_count'  => $stockCritico,
                    'ventas_mensuales'     => $ventasMensuales,
                    'top_productos'        => $topProductos,
                    'productos_stock'      => $productosStock,
                    'pedidos_mensuales'    => $pedidosMensuales,
                    'clientes_mensuales'   => $clientesMensuales,
                    'pedidos_resumen'      => $pedidosResumen,
                    'devoluciones_resumen' => $devolucionesResumen,
                    'citas_resumen'        => $citasResumen,
                ],
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => $e->getMessage(),
                'line'    => $e->getLine(),
            ], 500);
        }
    }

    public function getDashboardStats(Request $request)
    {
        return $this->getAdminDashboardStats($request);
    }
}
