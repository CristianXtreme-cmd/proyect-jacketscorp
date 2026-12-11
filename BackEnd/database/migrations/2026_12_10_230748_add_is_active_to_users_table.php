<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->boolean('is_active')->default(true)->after('role');
            $table->timestamp('status_updated_at')->nullable()->after('is_active');
        });
    }

    public function down(): void
    {
        Schema\Blueprint::class;
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn(['is_active', 'status_updated_at']);
        });
    }
};
