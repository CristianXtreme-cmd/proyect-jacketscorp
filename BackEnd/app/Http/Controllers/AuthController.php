<?php

namespace App\Http\Controllers;// Definicion del namespace del controlador
use App\Models\User;//Importacion del modelo User
use Illuminate\Http\Request;//Importacion de Request permite manejar las solicitudes HTTP
use Illuminate\Support\Facades\Validator;//Importacion de Validator permite validar los datos de las solicitudes
use Tymon\JWTAuth\Facades\JWTAuth;//Importacion de JWTAuth para manejar la autenticacion con JWT
use Tymon\JWTAuth\Exceptions\JWTException;//Importacion de JWTException para manejar excepciones relacionadas con JWT
use Illuminate\Support\Facades\Auth; //Importacion de Auth para manejar la autenticacion
class AuthController extends Controller //Definicion de la clase AuthController que extiende de Controller
{
    //Funcion para registrar usuario
    public function register(Request $request) {
        // // Validar los datos de la solicitud antes de crear el usuario 
        $validator = Validator::make($request->all(), [
            'name' => 'required|string|min:9|max:100',
            'role' => 'required|string|in:admin,user',
            'email' => 'required|string|email|min:10|max:50|unique:users',
            'password' => 'required|string|min:10|confirmed',
        ]);
          // if de validacion
        if($validator->fails()){
            return response()->json(['errors'=>$validator->errors()],422);
        }
        //Crear usuario
        //la variable request obtiene los datos del usuario y se asignan a los campos correspondientes en la base de datos
        User::create([
            'name'=>$request->get('name'),
            'role'=>$request->get('role'),
            'email'=>$request->get('email'),
            'password'=>$request->get('password'),
        ]);
        return response()->json(['message'=>'Se registro conrrectamente'],200);
    }
    //Funcion para login solo se nevesita email y password
    public function login(Request $request){
        $validator = Validator::make($request->all(),[
            'email'=>'required|string|email|min:10|max:50',
            'password'=>'required|string|min:10',
        ]);
    
    if($validator->fails()){
        return response()->json(['errors'=>$validator->errors()],422);
    }
   $crendentials = $request->only('email','password'); // email y password

try {
    // Intentar autenticar
    if(!$token = JWTAuth::attempt($crendentials)){
        return response()->json(['error'=>'No autorizado'],401);
    }

    // Obtener el usuario autenticado
    $user = Auth::user();

    // Generar un token con claims personalizados
    $customToken = JWTAuth::claims([
        'email' => $user->email,
        'role'  => $user->role
    ])->attempt($crendentials);

} catch (JWTException $e) {
    return response()->json(['error'=>'No autorizado'],500);
}

return response()->json(['token' => $customToken],200);
   //Retorna el token si la autenticacion es exitosa
}
//Funcion para obtener el usuario autenticado
public function getUser(){
    //parseToken analiza el token de la solicitud y authenticate obtiene el usuario asociado a ese token
    $user=JWTAuth::parseToken()->authenticate();
    return response()->json(['user'=>$user],200);
}
//Funcion para cerrar sesion
public function logout(){
    //Invalida el token actual para cerrar la sesion del usuario
    JWTAuth::invalidate(JWTAuth::getToken()); 
    return response()->json(['message' => 'Cierre de sesión exitoso'], 200);
}

}