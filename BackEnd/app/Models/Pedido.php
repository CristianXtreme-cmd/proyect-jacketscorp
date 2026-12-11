<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;

class Pedido extends Model
{
    use HasFactory;

    protected $table = 'pedidos';
    public $timestamps = false;

    protected $fillable = [
        'user_id',
        'codigo_registro',
        'nombre_producto',
        'talla',
        'color',
        'cantidad',
        'nombre_cliente',
        'telefono',
        'direccion',
        'estado',
    ];
}
