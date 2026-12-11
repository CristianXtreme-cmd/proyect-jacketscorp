<?php

namespace App\Http\Controllers;

use App\Models\Devolucion;
use App\Models\Venta;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Validator;

class DevolucionController extends Controller
{
    public function index(Request $request)
    {
        $user = $request->user() ?? auth('api')->user();
        $role = strtolower(trim((string) ($user->role ?? '')));

        if ($user && $role === 'admin') {
            $devoluciones = Devolucion::with('user', 'venta')->orderBy('id', 'desc')->get();
        } else {
            $devoluciones = $user
                ? Devolucion::with('venta')->where('user_id', $user->id)->orderBy('id', 'desc')->get()
                : collect();
        }

        return response()->json($devoluciones, 200);
    }

    public function store(Request $request)
    {
        $user = $request->user() ?? auth('api')->user();

        $validator = Validator::make($request->all(), [
            'venta_id' => 'required|exists:ventas,id',
            'motivo'   => 'required|string|max:500',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        $venta = Venta::find($request->venta_id);
        $isAdmin = $user && strtolower(trim((string) ($user->role ?? ''))) === 'admin';

        if (
            !$isAdmin &&
            $venta &&
            Schema::hasColumn('ventas', 'user_id') &&
            $venta->user_id !== null &&
            (int) $venta->user_id !== (int) $user->id
        ) {
            return response()->json(['message' => 'No puedes solicitar devolución de una venta que no te pertenece'], 403);
        }

        $yaExiste = Devolucion::where('venta_id', $request->venta_id)
            ->where('user_id', $user->id)
            ->whereIn('estado', ['Pendiente', 'Aprobada'])
            ->exists();

        if ($yaExiste) {
            return response()->json(['message' => 'Ya existe una solicitud de devolución activa o aprobada para esta venta'], 422);
        }

        $devolucion = Devolucion::create([
            'user_id'  => $user->id,
            'venta_id' => $request->venta_id,
            'motivo'   => $request->motivo,
            'estado'   => 'Pendiente',
        ]);

        return response()->json(['message' => 'Solicitud de devolución creada con éxito', 'data' => $devolucion], 201);
    }

    public function updateEstado(Request $request, $id)
    {
        $user = $request->user() ?? auth('api')->user();
        $role = strtolower(trim((string) ($user->role ?? '')));

        if (!$user || $role !== 'admin') {
            return response()->json(['message' => 'No autorizado'], 403);
        }

        $validator = Validator::make($request->all(), [
            'estado' => 'required|in:Pendiente,Aprobada,Rechazada',
        ]);

        if ($validator->fails()) {
            return response()->json(['errors' => $validator->errors()], 422);
        }

        $devolucion = Devolucion::find($id);
        if (!$devolucion) {
            return response()->json(['message' => 'Devolución no encontrada'], 404);
        }

        $devolucion->update([
            'estado' => $request->estado
        ]);

        return response()->json(['message' => 'Estado de devolución actualizado correctamente', 'data' => $devolucion], 200);
    }

    public function destroy($id)
    {
    $user = request()->user() ?? auth('api')->user();
    $role = strtolower(trim((string) ($user->role ?? '')));

    if (!$user || $role !== 'admin') {
        return response()->json(['message' => 'No autorizado'], 403);
    }

    $devolucion = Devolucion::find($id);
    if (!$devolucion) {
        return response()->json(['message' => 'Devolución no encontrada'], 404);
    }

    $devolucion->delete();

    return response()->json(['message' => 'Devolución eliminada correctamente'], 200);
    }
}
