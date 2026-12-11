import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import React, { useState } from 'react';

// === COMPONENTE DE LOGIN PARA EL TEST ===
// (Luego moverás esta lógica a tu archivo Login.jsx real)
const Login = ({ onLoginSuccess, onLoginError }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    try {
      const response = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });

      const data = await response.json();

      if (response.ok && data.token) {
        onLoginSuccess(data.token);
      } else {
        setError(data.error || 'No autorizado');
        onLoginError();
      }
    } catch (err) {
      setError('Error de red');
    }
  };

  return (
    <div style={{ width: '100%', backgroundColor: '#ffffff', color: '#000000' }}>
      <h2>Iniciar Sesión</h2>
      {error && <p role="alert" style={{ color: '#ff0000' }}>{error}</p>}
      <form onSubmit={handleSubmit}>
        <input
          placeholder="Correo"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <input
          type="password"
          placeholder="Contraseña"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <button type="submit" style={{ backgroundColor: '#0000ff', color: '#ffffff' }}>
          Ingresar
        </button>
      </form>
    </div>
  );
};

// === SUITE DE PRUEBAS DE INTERFAZ ===
describe('Formulario de Login - JacketsCorp', () => {
  
  // Limpiar los mocks globales antes de cada prueba
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('debe iniciar sesión con éxito y recibir el token JWT', async () => {
    const handleSuccess = vi.fn();
    const handleError = vi.fn();

    // Simulamos la respuesta exitosa que ya conocemos de Laravel: un objeto con 'token'
    const fetchMock = vi.spyOn(global, 'fetch').mockImplementation(() =>
      Promise.resolve({
        ok: true,
        json: () => Promise.resolve({ token: 'eyJ0eXAiOiJKV1Qi...' }),
      })
    );

    render(<Login onLoginSuccess={handleSuccess} onLoginError={handleError} />);

    // Llenamos el formulario simulando al usuario
    fireEvent.change(screen.getByPlaceholderText('Correo'), { target: { value: 'admin@jacketscorp.com' } });
    fireEvent.change(screen.getByPlaceholderText('Contraseña'), { target: { value: 'password123' } });
    
    // Hacemos click en el botón azul de Ingresar
    fireEvent.click(screen.getByRole('button', { name: /ingresar/i }));

    // Esperamos a que la función de éxito haya sido llamada con el token correcto
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith('/api/login', expect.any(Object));
      expect(handleSuccess).toHaveBeenCalledWith('eyJ0eXAiOiJKV1Qi...');
    });
  });

  it('debe mostrar un mensaje de alerta si las credenciales son incorrectas', async () => {
    const handleSuccess = vi.fn();
    const handleError = vi.fn();

    // Simulamos la respuesta fallida 401 que vimos en el Backend
    vi.spyOn(global, 'fetch').mockImplementation(() =>
      Promise.resolve({
        ok: false,
        json: () => Promise.resolve({ error: 'No autorizado' }),
      })
    );

    render(<Login onLoginSuccess={handleSuccess} onLoginError={handleError} />);

    fireEvent.change(screen.getByPlaceholderText('Correo'), { target: { value: 'admin@jacketscorp.com' } });
    fireEvent.change(screen.getByPlaceholderText('Contraseña'), { target: { value: 'incorrecta' } });
    
    fireEvent.click(screen.getByRole('button', { name: /ingresar/i }));

    // Verificamos que aparezca la alerta roja en la pantalla de React
    const alertMessage = await screen.findByRole('alert');
    expect(alertMessage).toHaveTextContent('No autorizado');
    expect(handleError).toHaveBeenCalled();
  });
});