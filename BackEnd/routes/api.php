<?php

use App\Http\Controllers\AuthController;
use App\Http\Controllers\ProductController;
use App\Http\Controllers\CategoriaController;
use App\Http\Controllers\VentaController;
use App\Http\Controllers\ClienteController;
use App\Http\Controllers\DetalleVentaController;
use App\Http\Controllers\InventarioController;
use App\Http\Controllers\ReportController;
use App\Http\Controllers\PedidoController;
use App\Http\Controllers\Api\PedidoVerificadorController;
use App\Http\Controllers\Auth\PasswordResetController;
use App\Http\Controllers\DevolucionController;
use App\Http\Controllers\CitaController;
use App\Http\Controllers\UserController;
use App\Http\Middleware\IsAdmin;
use App\Http\Middleware\IsUserAuth;
use Illuminate\Support\Facades\Route;

// ---------------- Rutas Públicas ----------------
Route::get('/storage-file/{path}', function ($path) {
    $fullPath = storage_path('app/public/' . $path);

    if (!file_exists($fullPath)) {
        abort(404);
    }

    return response()->file($fullPath);
})->where('path', '.*');

Route::post('register', [AuthController::class, 'register']);
Route::post('login', [AuthController::class, 'login']);

Route::post('forgot-password', [PasswordResetController::class, 'sendResetLink']);
Route::post('reset-password', [PasswordResetController::class, 'resetPassword']);

Route::get('products', [ProductController::class, 'getProducts']);
Route::get('products/{id}', [ProductController::class, 'getProductById']);

// ---------------- Rutas Privadas ----------------
Route::middleware([IsUserAuth::class])->group(function () {

    Route::post('logout', [AuthController::class, 'logout']);
    Route::get('me', [AuthController::class, 'getUser']);
    Route::get('dashboard-stats', [VentaController::class, 'getDashboardData']);

    Route::get('categorias', [CategoriaController::class, 'getCategorias']);
    Route::get('ventas', [VentaController::class, 'getVentas']);
    Route::get('detalle-ventas', [DetalleVentaController::class, 'getDetalles']);
    Route::get('inventarios', [InventarioController::class, 'getInventarios']);

    // Pedidos y Verificador
    Route::get('pedidos/verificar/{codigo}', [PedidoVerificadorController::class, 'buscarPorCodigo']);
    Route::get('pedidos', [PedidoController::class, 'getPedidos']);
    Route::get('pedidos/{id}', [PedidoController::class, 'getPedidoById']);
    Route::post('pedidos', [PedidoController::class, 'addPedido']);
    Route::patch('pedidos/{id}/cancelar', [PedidoController::class, 'cancelPedido']);

    // Devoluciones (Usuario normal y Admin)
    Route::get('devoluciones', [DevolucionController::class, 'index']);
    Route::post('devoluciones', [DevolucionController::class, 'store']);

    // Citas (Clientes y Admin)
    Route::get('citas/horas-ocupadas', [CitaController::class, 'horasOcupadas']);
    Route::get('citas', [CitaController::class, 'index']);
    Route::get('citas/{id}', [CitaController::class, 'show']);
    Route::post('citas', [CitaController::class, 'store']);
    Route::put('citas/{id}', [CitaController::class, 'update']);
    Route::patch('citas/{id}/cancelar', [CitaController::class, 'cancelar']);

    // ---------------- Rutas de Administración (IsAdmin) ----------------
    Route::middleware([IsAdmin::class])->group(function () {

        // Gestión Administrativa de Usuarios
        Route::get('users', [UserController::class, 'index']);
        Route::patch('users/{id}/status', [UserController::class, 'updateStatus']);
        Route::post('users/register-admin', [AuthController::class, 'registerAdmin']);

        Route::post('pedidos/verificar/confirmar-entrega', [PedidoVerificadorController::class, 'confirmarEntrega']);

        Route::controller(ProductController::class)->group(function () {
            Route::post('products', 'addProduct');
            Route::put('products/{id}', 'updateProductoById');
            Route::delete('products/{id}', 'deleteProductById');
        });

        Route::controller(PedidoController::class)->group(function () {
            Route::put('pedidos/{id}', 'updatePedidoById');
            Route::delete('pedidos/{id}', 'deletePedidoById');
        });

        Route::controller(CategoriaController::class)->group(function () {
            Route::post('categorias', 'addCategoria');
            Route::get('categorias/{id}', 'getCategoriaById');
            Route::patch('categorias/{id}', 'updateCategoriaById');
            Route::delete('categorias/{id}', 'deleteCategoriaById');
        });

        Route::controller(VentaController::class)->group(function () {
            Route::post('ventas', 'store');
            Route::get('ventas/{id}', 'show');
            Route::put('ventas/{id}', 'update');
            Route::delete('ventas/{id}', 'destroy');
        });

        Route::controller(ClienteController::class)->group(function () {
            Route::get('clientes', 'index');
            Route::post('clientes', 'store');
            Route::get('clientes/{id}', 'show');
            Route::put('clientes/{id}', 'update');
            Route::delete('clientes/{id}', 'destroy');
        });

        Route::controller(DetalleVentaController::class)->group(function () {
            Route::post('detalle-ventas', 'addDetalle');
            Route::get('detalle-ventas/{id}', 'getDetalleById');
            Route::put('detalle-ventas/{id}', 'updateDetalleById');
            Route::delete('detalle-ventas/{id}', 'deleteDetalleById');
        });

        // Gestión de Inventario y Stock
        Route::controller(InventarioController::class)->group(function () {
            Route::post('inventarios', 'addInventario');
            Route::get('inventarios/{id}', 'getInventarioById');
            Route::put('inventarios/{id}', 'updateInventarioById');
            Route::delete('inventarios/{id}', 'deleteInventarioById');
        });

        // Gestión Administrativa de Devoluciones
        Route::patch('devoluciones/{id}/estado', [DevolucionController::class, 'updateEstado']);
        Route::delete('devoluciones/{id}', [DevolucionController::class, 'destroy']);
        Route::get('/admin/reports/dashboard', [ReportController::class, 'getAdminDashboardStats']);

        // Gestión Administrativa de Citas
        Route::patch('citas/{id}/estado', [CitaController::class, 'updateEstado']);
        Route::delete('citas/{id}', [CitaController::class, 'destroy']);
    });
});
