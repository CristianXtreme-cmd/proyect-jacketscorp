<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Foundation\Testing\WithFaker;
use Tests\TestCase;
use App\Models\User;
use PHPUnit\Framework\Attributes\Test;
use Illuminate\Support\Facades\Hash;

class UserIntegrationTest extends TestCase
{
    use RefreshDatabase;

    #[Test]
    public function a_user_can_login_and_receive_a_jwt_token(): void
    {
        // 1. Arrange: Crear el usuario con su rol y contraseña encriptada correctamente
        $user = User::factory()->create([
            'email' => 'admin@jacketscorp.com',
            'password' => Hash::make('password123'),
            'role' => 'admin',
        ]);

        $payload = [
            'email' => 'admin@jacketscorp.com',
            'password' => 'password123',
        ];

        // 2. Act: Enviar los datos al endpoint de tu API
        $response = $this->postJson('/api/login', $payload);

        // 3. Assert: Verificar el estado 200 y que la estructura contenga la llave 'token'
        $response->assertStatus(200)
                 ->assertJsonStructure([
                     'token' // <-- Estructura exacta de tu backend
                 ]);
    }

    #[Test]
    public function a_user_cannot_login_with_incorrect_credentials(): void
    {
        $user = User::factory()->create([
            'email' => 'admin@jacketscorp.com',
            'password' => Hash::make('password123'),
            'role' => 'admin',
        ]);

        $payload = [
            'email' => 'admin@jacketscorp.com',
            'password' => 'clave_incorrecta',
        ];

        $response = $this->postJson('/api/login', $payload);

        $response->assertStatus(401);
    }
}
