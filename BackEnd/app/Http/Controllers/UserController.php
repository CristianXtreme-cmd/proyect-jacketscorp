<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class UserController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = User::query()
            ->select([
                'id',
                'name',
                'email',
                'role',
                'is_active',
                'status_updated_at',
                'created_at',
                'updated_at',
            ])
            ->orderByDesc('id');

        if ($request->filled('search')) {
            $search = trim((string) $request->input('search'));
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                  ->orWhere('email', 'like', "%{$search}%");
            });
        }

        if ($request->filled('status') && in_array($request->input('status'), ['active', 'inactive'], true)) {
            $query->where('is_active', $request->input('status') === 'active');
        }

        if ($request->filled('role') && in_array($request->input('role'), ['admin', 'user'], true)) {
            $query->where('role', $request->input('role'));
        }

        $users = $query->get();

        return response()->json([
            'users' => $users,
            'summary' => [
                'total' => $users->count(),
                'active' => $users->where('is_active', true)->count(),
                'inactive' => $users->where('is_active', false)->count(),
            ],
            'refreshed_at' => now()->toDateTimeString(),
        ]);
    }

    public function updateStatus(Request $request, int $id): JsonResponse
    {
        $validated = $request->validate([
            'is_active' => ['required', 'boolean'],
        ]);

        $user = User::findOrFail($id);
        $currentUser = auth()->user();

        if ($currentUser && (int) $currentUser->id === (int) $user->id && !$validated['is_active']) {
            return response()->json([
                'message' => 'No puedes desactivar tu propia cuenta de administrador.',
            ], 422);
        }

        $user->update([
            'is_active' => (bool) $validated['is_active'],
            'status_updated_at' => now(),
        ]);

        return response()->json([
            'message' => $user->is_active
                ? 'Usuario activado correctamente.'
                : 'Usuario desactivado correctamente.',
            'user' => $user->only([
                'id',
                'name',
                'email',
                'role',
                'is_active',
                'status_updated_at',
                'created_at',
                'updated_at',
            ]),
        ]);
    }
}
