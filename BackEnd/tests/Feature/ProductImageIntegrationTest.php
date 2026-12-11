<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class ProductImageIntegrationTest extends TestCase
{
    use RefreshDatabase;

    public function test_puede_listar_productos_correctamente(): void
    {
        $response = $this->getJson('/api/products');

        $response->assertStatus(200);
    }

    public function test_puede_subir_y_servir_una_imagen_de_producto_desde_storage_file(): void
    {
        $directorio = storage_path('app/public/productos');
        if (!is_dir($directorio)) {
            mkdir($directorio, 0777, true);
        }

        $nombreArchivo = 'test-evidencia-phpunit.png';
        $rutaFisica = $directorio . DIRECTORY_SEPARATOR . $nombreArchivo;
        file_put_contents($rutaFisica, 'contenido-prueba');

        try {
            $this->assertFileExists($rutaFisica);

            $response = $this->get('/api/storage-file/productos/' . $nombreArchivo);
            $response->assertStatus(200);
        } finally {
            if (file_exists($rutaFisica)) {
                unlink($rutaFisica);
            }
        }
    }

    public function test_retorna_404_si_la_imagen_solicitada_no_existe(): void
    {
        Storage::fake('public');

        $response = $this->get('/api/storage-file/productos/no-existe.png');
        $response->assertStatus(404);
    }
}
