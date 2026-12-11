<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;
use Tymon\JWTAuth\Exceptions\JWTException;
use Tymon\JWTAuth\Facades\JWTAuth;

class AuthController extends Controller
{
    public function register(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'name'     => 'required|string|min:3|max:100',
            'email'    => 'required|string|email|max:100|unique:users',
            'password' => 'required|string|min:8|confirmed',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        $user = User::create([
            'name'              => trim($request->get('name')),
            'role'              => 'user',
            'is_active'         => true,
            'status_updated_at' => now(),
            'email'             => strtolower(trim($request->get('email'))),
            'password'          => $request->get('password'),
        ]);

        return response()->json([
            'message' => 'Se registró correctamente',
            'user'    => $user,
        ], 201);
    }

    public function registerAdmin(Request $request)
    {
        try {
            $authUser = $request->user() ?? JWTAuth::parseToken()->authenticate();
        } catch (JWTException $e) {
            return response()->json(['message' => 'Unauthorized'], 401);
        }

        if (!$authUser || strtolower(trim((string) $authUser->role)) !== 'admin') {
            return response()->json([
                'message' => 'Solo un administrador puede registrar nuevos administradores.',
            ], 403);
        }

        $validator = Validator::make($request->all(), [
            'name'     => 'required|string|min:3|max:100',
            'email'    => 'required|string|email|max:100|unique:users',
            'password' => 'required|string|min:8|confirmed',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        $adminUser = User::create([
            'name'              => trim($request->get('name')),
            'role'              => 'admin',
            'is_active'         => true,
            'status_updated_at' => now(),
            'email'             => strtolower(trim($request->get('email'))),
            'password'          => $request->get('password'),
        ]);

        return response()->json([
            'message' => 'Administrador registrado correctamente.',
            'user'    => $adminUser,
        ], 201);
    }

    public function login(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'email'    => 'required|string|email|max:100',
            'password' => 'required|string|min:6',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        $credentials = [
            'email'    => strtolower(trim($request->get('email'))),
            'password' => $request->get('password'),
        ];

        try {
            if (!auth('api')->attempt($credentials)) {
                return response()->json(['error' => 'Credenciales inválidas'], 401);
            }

            $user = auth('api')->user();

            if (!$user->is_active) {
                auth('api')->logout();
                return response()->json([
                    'message' => 'usuario desactivado pongase en contacto con un admin o tecnico en soporte',
                ], 403);
            }

            $customToken = JWTAuth::claims([
                'sub'       => $user->id,
                'name'      => $user->name,
                'email'     => $user->email,
                'role'      => $user->role,
                'is_active' => (bool) $user->is_active,
            ])->attempt($credentials);

            if (!$customToken) {
                return response()->json(['error' => 'No autorizado'], 401);
            }
        } catch (JWTException $e) {
            return response()->json(['error' => 'No se pudo generar el token'], 500);
        }

        return response()->json([
            'token' => $customToken,
            'user'  => $user,
        ], 200);
    }

    public function getUser(Request $request)
    {
        try {
            $user = $request->user() ?? JWTAuth::parseToken()->authenticate();

            if (!$user) {
                return response()->json(['message' => 'Unauthorized'], 401);
            }

            return response()->json(['user' => $user], 200);
        } catch (JWTException $e) {
            return response()->json(['message' => 'Unauthorized'], 401);
        }
    }

    public function logout()
    {
        try {
            $token = JWTAuth::getToken();
            if ($token) {
                JWTAuth::invalidate($token);
            }
            return response()->json(['message' => 'Cierre de sesión exitoso'], 200);
        } catch (JWTException $e) {
            return response()->json(['message' => 'Token inválido o ya cerrado'], 200);
        }
    }
}
