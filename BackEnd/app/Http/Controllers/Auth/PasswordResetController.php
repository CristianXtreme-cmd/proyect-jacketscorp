<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use App\Models\User;

class PasswordResetController extends Controller
{
    // 1. Generar token y enviarlo por correo
    public function sendResetLink(Request $request)
    {
        $request->validate(['email' => 'required|email|exists:users,email']);

        $token = Str::random(60);

        DB::table('password_reset_tokens')->updateOrInsert(
            ['email' => $request->email],
            [
                'token' => Hash::make($token),
                'created_at' => now(),
            ]
        );

        $appName = config('app.name', 'JacketsCorp');
        $body = "Hola,\n\nSolicitaste restablecer tu contraseña en {$appName}.\n\n"
              . "Tu token de recuperación es:\n{$token}\n\n"
              . "Si no solicitaste este cambio, ignora este mensaje.";

        try {
            Mail::raw($body, function ($message) use ($request, $appName) {
                $message->to($request->email)
                        ->subject("{$appName} - Token de recuperación de contraseña");
            });
        } catch (\Throwable $e) {
            return response()->json([
                'message' => 'No se pudo enviar el correo de recuperación. Revisa la configuración MAIL en .env.',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }

        $response = [
            'message' => 'Se ha enviado el token de recuperación a tu correo electrónico.',
        ];

        if (app()->environment('local') && config('app.debug')) {
            $response['debug_token'] = $token;
        }

        return response()->json($response, 200);
    }

    // 2. Restablecer la nueva contraseña
    public function resetPassword(Request $request)
    {
        $request->validate([
            'email' => 'required|email|exists:users,email',
            'token' => 'required',
            'password' => 'required|min:6|confirmed',
        ]);

        $record = DB::table('password_reset_tokens')->where('email', $request->email)->first();

        if (!$record || !Hash::check($request->token, $record->token)) {
            return response()->json(['message' => 'El token de recuperación es inválido o ha expirado.'], 400);
        }

        $user = User::where('email', $request->email)->first();
        $user->password = $request->password;
        $user->save();

        DB::table('password_reset_tokens')->where('email', $request->email)->delete();

        return response()->json(['message' => 'Contraseña actualizada correctamente.'], 200);
    }
}
