<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('citas') && !Schema::hasColumn('citas', 'pedido_id')) {
            Schema::table('citas', function (Blueprint $table) {
                $table->unsignedBigInteger('pedido_id')->nullable()->after('user_id')->index();

                if (Schema::hasTable('pedidos')) {
                    $table->foreign('pedido_id')
                        ->references('id')
                        ->on('pedidos')
                        ->onDelete('set null');
                }
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('citas') && Schema::hasColumn('citas', 'pedido_id')) {
            Schema::table('citas', function (Blueprint $table) {
                if (Schema::hasTable('pedidos')) {
                    try {
                        $table->dropForeign(['pedido_id']);
                    } catch (\Throwable $e) {
                        // Ignora si no existe la restricción foránea
                    }
                }
                $table->dropColumn('pedido_id');
            });
        }
    }
};
