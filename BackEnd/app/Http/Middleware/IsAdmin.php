<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;
use Tymon\JWTAuth\Exceptions\JWTException;
use Tymon\JWTAuth\Facades\JWTAuth;

class IsAdmin
{
    public function handle(Request $request, Closure $next): Response
    {
        try {
            $user = $request->user() ?? JWTAuth::parseToken()->authenticate();

            if (!$user) {
                return response()->json(['message' => 'Unauthorized'], 401);
            }

            $role = strtolower(trim((string) ($user->role ?? '')));
            if ($role !== 'admin') {
                return response()->json(['message' => 'Forbidden: admin access required'], 403);
            }

            return $next($request);
        } catch (JWTException $e) {
            return response()->json(['message' => 'Unauthorized'], 401);
        }
    }
}
