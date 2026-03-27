<?php

use App\Http\Controllers\AuthController;
use App\Http\Controllers\ProductController;
use App\Http\Middleware\IsAdmin;
use App\Http\Middleware\IsUserAuth;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

//Rutas publicas
Route::post('register', [AuthController::class, 'register']);
Route::post('login', [AuthController::class, 'login']);

//Rutas privadas
Route::middleware(IsUserAuth::class)->group(function() {
    Route::controller(AuthController::class)->group(function() {
        Route::post('logout', 'logout');
        Route::get('me','getUser');
    });

Route::get('products', [ProductController::class, 'getProducts']);

Route::middleware([IsAdmin::class])->group(function() {
    Route::controller(ProductController::class)->group(function() {
        Route::post('products', 'addProduct');
        Route::get('/products/{id}', 'getProductById');
        Route::patch('/products/{id}', 'updateProductoById');
        Route::delete('/products/{id}', 'deleteProductById');
    });
});
});
