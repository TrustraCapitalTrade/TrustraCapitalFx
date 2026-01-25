import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

export default function Dashboard({ token, user }) {
  const [balance, setBalance] = useState(user?.balance || 0);
  const [plan, setPlan] = useState(user?.plan || 'Rio');
  const [email, setEmail] = useState(user?.email || '');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const BACKEND_URL = 'https://trustracapitalfx-d8w7.onrender.com';

  useEffect(() => {
    if (user) {
      setEmail(user.email);
      setBalance(user.balance);
      setPlan(user.plan);
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (!token) return;
    fetch(`${BACKEND_URL}/api/me`, { headers: { Authorization: `Bearer ${token}` } })
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          setEmail(data.user.email);
          setBalance(data.user.balance);
          setPlan(data.user.plan);
        } else setError('Failed to fetch user info');
      })
      .catch(() => setError('Network error'))
      .finally(() => setLoading(false));
  }, [token]);

  const handleLogout = () => {
    localStorage.removeItem('token');
    navigate('/login');
  };

  if (loading) return <div className="p-6 text-center">Loading...</div>;

  return (
    <div className="max-w-3xl mx-auto mt-10 p-6 bg-[#1c1f2b] rounded shadow text-white">
      <h2 className="text-2xl font-bold mb-4">Dashboard</h2>
      {error && <p className="text-red-500 mb-4">{error}</p>}
      <div className="mb-6">
        <p><strong>Email:</strong> {email}</p>
        <p><strong>Balance:</strong> ${balance.toFixed(2)}</p>
        <p><strong>Plan:</strong> {plan}</p>
      </div>
      <button onClick={handleLogout} className="px-4 py-2 bg-red-600 rounded hover:bg-red-500">Logout</button>
    </div>
  );
}
