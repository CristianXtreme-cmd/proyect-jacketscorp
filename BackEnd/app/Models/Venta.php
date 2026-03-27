<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;

class Venta extends Model
{
    use HasFactory;

    protected $table = 'ventas'; // Explicitamos el nombre de la tabla

    protected $fillable = [
        'fecha',
        'total',
        'metodo_pago',
    ];

    protected $casts = [
        'total' => 'float',
        'fecha' => 'datetime',
    ];
}