<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class AdminSeeder extends Seeder
{
    public function run(): void
    {
        $admins = [
            [
                'name'              => 'Admin Principal',
                'email'             => 'admin@jacketscorp.com',
                'password'          => Hash::make('Admin12345*'),
                'role'              => 'admin',
                'is_active'         => true,
                'status_updated_at' => now(),
            ],
            [
                'name'              => 'Soporte Técnico',
                'email'             => 'soporte@jacketscorp.com',
                'password'          => Hash::make('Soporte12345*'),
                'role'              => 'admin',
                'is_active'         => true,
                'status_updated_at' => now(),
            ],
        ];

        foreach ($admins as $adminData) {
            User::updateOrCreate(
                ['email' => $adminData['email']],
                $adminData
            );
        }
    }
}
