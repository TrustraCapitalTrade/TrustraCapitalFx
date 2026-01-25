import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';

const BACKEND_URL = 'https://trustracapitalfx-d8w7.onrender.com';

export default function Login({ setToken }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const handleLogin = async e => {
    e.preventDefault();
    setError('');
    try {
      const res = await fetch(`${BACKEND_URL}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (data.success) {
        setToken(data.token);
        navigate('/dashboard');
      } else setError(data.message || 'Login failed');
    } catch (err) {
      console.error(err);
      setError('Network error');
    }
  };

  return (
    <div className="max-w-md mx-auto mt-20 p-6 bg-[#1c1f2b] rounded shadow">
      <h2 className="text-2xl font-bold mb-4">Login</h2>
      {error && <p className="mb-2 text-red-500">{error}</p>}
      <form onSubmit={handleLogin} className="flex flex-col gap-4">
        <input type="email" placeholder="Email" value={email} required onChange={e => setEmail(e.target.value)} className="p-2 rounded bg-[#0a0e17] border border-gray-600 text-white" />
        <input type="password" placeholder="Password" value={password} required onChange={e => setPassword(e.target.value)} className="p-2 rounded bg-[#0a0e17] border border-gray-600 text-white" />
        <button type="submit" className="p-2 bg-[#4f46e5] rounded hover:bg-[#3730a3]">Login</button>
      </form>
      <p className="mt-4 text-gray-400">Don't have an account? <Link to="/register" className="text-blue-400 hover:underline">Register</Link></p>
    </div>
  );
}
