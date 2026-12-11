<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('pedidos') && !Schema::hasColumn('pedidos', 'codigo_registro')) {
            Schema::table('pedidos', function (Blueprint $table) {
                $table->string('codigo_registro', 30)->nullable()->unique();
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('pedidos') && Schema::hasColumn('pedidos', 'codigo_registro')) {
            Schema::table('pedidos', function (Blueprint $table) {
                $table->dropUnique(['codigo_registro']);
                $table->dropColumn('codigo_registro');
            });
        }
    }
};
