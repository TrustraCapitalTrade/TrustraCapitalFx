import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useState, useEffect } from 'react';
import Login from './components/Login';
import Register from './components/Register';
import Dashboard from './components/Dashboard';
import Landing from './components/Landing';
import Terms from './components/Terms';
import Privacy from './components/Privacy';
import './index.css';

export default function App() {
  const [token, setToken] = useState(localStorage.getItem('token') || '');
  const [user, setUser] = useState(null);
  const BACKEND_URL = 'https://trustracapitalfx-d8w7.onrender.com';

  useEffect(() => {
    if (token) localStorage.setItem('token', token);
    else localStorage.removeItem('token');
  }, [token]);

  useEffect(() => {
    if (!token) return;
    fetch(`${BACKEND_URL}/api/me`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(res => res.json())
      .then(data => {
        if (data.success) setUser(data.user);
        else setToken('');
      })
      .catch(() => setToken(''));
  }, [token]);

  const ProtectedRoute = ({ children }) => (token ? children : <Navigate to="/login" replace />);

  return (
    <BrowserRouter>
      <div className="min-h-screen bg-[#0a0e17] text-white">
        <Routes>
          <Route path="/" element={<Landing token={token} />} />
          <Route path="/login" element={<Login setToken={setToken} />} />
          <Route path="/register" element={<Register setToken={setToken} />} />
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <Dashboard token={token} user={user} />
              </ProtectedRoute>
            }
          />
          <Route path="/terms" element={<Terms />} />
          <Route path="/privacy" element={<Privacy />} />
        </Routes>
      </div>
    </BrowserRouter>
  );
}
