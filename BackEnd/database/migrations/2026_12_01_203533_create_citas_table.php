<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('citas', function (Blueprint $table) {
            $table->id();
            $table->string('codigo_cita', 25)->unique();
            $table->unsignedBigInteger('user_id')->nullable()->index();
            $table->string('nombre_cliente', 150);
            $table->string('telefono', 30);
            $table->string('email', 150)->nullable();
            $table->string('tipo_servicio', 100);
            $table->string('modalidad', 30)->default('Presencial');
            $table->date('fecha')->index();
            $table->string('hora', 10)->index();
            $table->text('notas')->nullable();
            $table->text('notas_admin')->nullable();
            $table->string('estado', 30)->default('Pendiente')->index();
            $table->timestamps();

            $table->foreign('user_id')
                ->references('id')
                ->on('users')
                ->onDelete('cascade');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('citas');
    }
};
