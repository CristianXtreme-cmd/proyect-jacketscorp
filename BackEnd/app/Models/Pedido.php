<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;

class Pedido extends Model
{
    use HasFactory;

    // Nombre de la tabla si no sigue la convención de Laravel (pedidos)
    protected $table = 'pedidos';

    protected $fillable = [
        'id',
        'nombre_producto',
        'talla',
        'color',
        'cantidad',
        'nombre_cliente',
        'telefono',
        'direccion'
    ];
}
