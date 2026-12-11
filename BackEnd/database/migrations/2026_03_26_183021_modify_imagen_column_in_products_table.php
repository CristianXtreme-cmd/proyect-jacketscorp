<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('products')) {
            return;
        }

        if (Schema::hasColumn('products', 'imagen')) {
            Schema::table('products', function (Blueprint $table) {
                $table->string('imagen', 255)->nullable()->change();
            });
        } else {
            Schema::table('products', function (Blueprint $table) {
                $table->string('imagen', 255)->nullable();
            });
        }
    }

    public function down(): void
    {
        if (!Schema::hasTable('products')) {
            return;
        }

        if (Schema::hasColumn('products', 'imagen')) {
            Schema::table('products', function (Blueprint $table) {
                $table->string('imagen', 45)->nullable()->change();
            });
        }
    }
};
