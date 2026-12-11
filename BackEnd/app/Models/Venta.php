<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;

class Venta extends Model
{
    use HasFactory;

    protected $table = 'ventas';

    protected $fillable = [
        'id_pedido',
        'fecha',
        'total',
        'metodo_pago',
        'nombre_cliente',
        'telefono_cliente',
    ];

    protected $casts = [
        'id_pedido' => 'integer',
        'total' => 'float',
        'fecha' => 'datetime',
    ];
}
