<?php

namespace App\Console\Commands;

use App\Models\User;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Log;

class SyncDailyUsersCommand extends Command
{
    protected $signature = 'users:sync-daily';

    protected $description = 'Sincroniza y registra el resumen diario de usuarios activos e inactivos';

    public function handle(): int
    {
        $total = User::count();
        $activos = User::where('is_active', true)->count();
        $inactivos = User::where('is_active', false)->count();
        $fecha = now()->toDateTimeString();

        Log::info('Sincronización diaria de usuarios', [
            'total'     => $total,
            'activos'   => $activos,
            'inactivos' => $inactivos,
            'fecha'     => $fecha,
        ]);

        $this->info("Usuarios sincronizados ({$fecha}): Total={$total}, Activos={$activos}, Inactivos={$inactivos}");

        return self::SUCCESS;
    }
}
