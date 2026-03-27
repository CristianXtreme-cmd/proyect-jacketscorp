<?php

use App\Http\Controllers\AuthController;
use App\Http\Controllers\ProductController;
use App\Http\Controllers\CategoriaController;
use App\Http\Controllers\VentaController;
use App\Http\Controllers\ClienteController;
use App\Http\Controllers\DetalleVentaController;
use App\Http\Controllers\InventarioController;
use App\Http\Controllers\ReportController;
use App\Http\Controllers\PedidoController; // Importado correctamente
use App\Http\Middleware\IsAdmin;
use App\Http\Middleware\IsUserAuth;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| API Routes - JacketsCorp
|--------------------------------------------------------------------------
*/

// ---------------- Rutas Públicas ----------------

// Servir imágenes del storage (sin autenticación)
Route::get('/storage-file/{path}', function ($path) {
    $fullPath = storage_path('app/public/' . $path);

    if (!file_exists($fullPath)) {
        abort(404);
    }

    return response()->file($fullPath);
})->where('path', '.*');

// Autenticación
Route::post('register', [AuthController::class, 'register']);
Route::post('login', [AuthController::class, 'login']);

// Productos: Lectura pública (Catálogo)
Route::get('products', [ProductController::class, 'getProducts']);
Route::get('products/{id}', [ProductController::class, 'getProductById']);


// ---------------- Rutas Privadas ----------------
// Requieren que el usuario esté autenticado
Route::middleware([IsUserAuth::class])->group(function () {

    // ----- Perfil y Autenticación -----
    Route::post('logout', [AuthController::class, 'logout']);
    Route::get('me', [AuthController::class, 'getUser']);

    // ----- Dashboard -----
    Route::get('dashboard-stats', [VentaController::class, 'getDashboardData']);

    // ----- Rutas de Solo Lectura (Disponibles para cualquier usuario logueado) -----
    Route::get('categorias', [CategoriaController::class, 'getCategorias']);
    Route::get('ventas', [VentaController::class, 'getVentas']);
    Route::get('clientes', [ClienteController::class, 'getClientes']);
    Route::get('detalle-ventas', [DetalleVentaController::class, 'getDetalles']);
    Route::get('inventarios', [InventarioController::class, 'getInventarios']);

    // Lectura de Pedidos para usuarios
    Route::get('pedidos', [PedidoController::class, 'getPedidos']);
    Route::get('pedidos/{id}', [PedidoController::class, 'getPedidoById']);


    // ----- Rutas de Administración (Solo para IsAdmin) -----
    Route::middleware([IsAdmin::class])->group(function () {

        // Gestión de Productos
        Route::controller(ProductController::class)->group(function () {
            Route::post('products', 'addProduct');
            Route::put('products/{id}', 'updateProductoById');
            Route::delete('products/{id}', 'deleteProductById');
        });

        // Gestión de Pedidos (CRUD Completo para Admin)
        Route::controller(PedidoController::class)->group(function () {
            Route::post('pedidos', 'addPedido');
            Route::put('pedidos/{id}', 'updatePedidoById');
            Route::delete('pedidos/{id}', 'deletePedidoById');
        });

        // Gestión de Categorías
        Route::controller(CategoriaController::class)->group(function () {
            Route::post('categorias', 'addCategoria');
            Route::get('categorias/{id}', 'getCategoriaById');
            Route::patch('categorias/{id}', 'updateCategoriaById');
            Route::delete('categorias/{id}', 'deleteCategoriaById');
        });

        // Gestión de Ventas
        Route::controller(VentaController::class)->group(function () {
            Route::get('ventas', 'index');
            Route::post('ventas', 'store');
            Route::get('ventas/{id}', 'show');
            Route::put('ventas/{id}', 'update');
            Route::delete('ventas/{id}', 'destroy');
        });

        // Gestión de Clientes
        Route::controller(ClienteController::class)->group(function () {
            Route::get('clientes', 'index');
            Route::post('clientes', 'store');
            Route::get('clientes/{id}', 'show');
            Route::put('clientes/{id}', 'update');
            Route::delete('clientes/{id}', 'destroy');
        });

        // Gestión de Detalles de Venta
        Route::controller(DetalleVentaController::class)->group(function () {
            Route::post('detalle-ventas', 'addDetalle');
            Route::get('detalle-ventas/{id}', 'getDetalleById');
            Route::put('detalle-ventas/{id}', 'updateDetalleById');
            Route::delete('detalle-ventas/{id}', 'deleteDetalleById');
        });

        // Gestión de Inventario
        Route::controller(InventarioController::class)->group(function () {
            Route::post('inventarios', 'addInventario');
            Route::get('inventarios/{id}', 'getInventarioById');
            Route::put('inventarios/{id}', 'updateInventarioById');
            Route::delete('inventarios/{id}', 'deletePedidoById');
        });

        // Reportes
        Route::get('/admin/reports/dashboard', [ReportController::class, 'getAdminDashboardStats']);

    }); // Fin Middleware IsAdmin
}); // Fin Middleware IsUserAuth
