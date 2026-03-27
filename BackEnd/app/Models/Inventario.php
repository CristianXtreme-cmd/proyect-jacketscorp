<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;

class Inventario extends Model
{
    use HasFactory;

    protected $table = 'inventarios';

    protected $primaryKey = 'id_inventario';

    protected $fillable = [
        'id_inventario',
        'id_producto',
        'cantidad',
        'stock_minimo',
        'nombre',
        'estado',
        'precio'
    ];
}
