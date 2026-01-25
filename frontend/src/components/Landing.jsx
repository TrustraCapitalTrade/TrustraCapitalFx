// src/components/Landing.jsx
import { Link } from 'react-router-dom';
import { useEffect, useState } from 'react';

export default function Landing({ token }) {
  const [btcPrice, setBtcPrice] = useState(null);

  // Fetch live BTC price
  useEffect(() => {
    const fetchPrice = async () => {
      try {
        const res = await fetch('https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=usd');
        const data = await res.json();
        setBtcPrice(data.bitcoin.usd);
      } catch (err) {
        console.error(err);
      }
    };
    fetchPrice();
    const interval = setInterval(fetchPrice, 60000); // refresh every 1 min
    return () => clearInterval(interval);
  }, []);

  const reviews = [
    { name: 'Alice', comment: 'Reliable and trustworthy platform!' },
    { name: 'Bob', comment: 'Fast deposits and withdrawals.' },
    { name: 'Charlie', comment: 'Professional support and guidance.' },
  ];

  return (
    <div className="min-h-screen bg-[#0a0e17] text-white">
      <header className="p-6 flex justify-between items-center">
        <h1 className="text-3xl font-bold">TrustraCapitalTrade</h1>
        <nav className="flex gap-4">
          {token ? (
            <Link to="/dashboard" className="hover:underline">Dashboard</Link>
          ) : (
            <>
              <Link to="/login" className="hover:underline">Login</Link>
              <Link to="/register" className="hover:underline">Register</Link>
            </>
          )}
          <Link to="/terms" className="hover:underline">Terms</Link>
          <Link to="/privacy" className="hover:underline">Privacy</Link>
        </nav>
      </header>

      <section className="text-center mt-16">
        <h2 className="text-4xl font-bold mb-4">Trading Made Simple</h2>
        <p className="mb-6 text-gray-300">Secure and professional trading platform operating since 2016.</p>
        {btcPrice && <p className="mb-6 text-xl">Live Bitcoin Price: ${btcPrice.toLocaleString()}</p>}
        <div className="flex justify-center gap-4">
          {token ? (
            <Link to="/dashboard" className="px-6 py-3 bg-blue-600 rounded hover:bg-blue-500">Go to Dashboard</Link>
          ) : (
            <>
              <Link to="/register" className="px-6 py-3 bg-green-600 rounded hover:bg-green-500">Get Started</Link>
              <Link to="/login" className="px-6 py-3 bg-gray-700 rounded hover:bg-gray-600">Login</Link>
            </>
          )}
        </div>
      </section>

      <section className="mt-20 max-w-4xl mx-auto p-6">
        <h3 className="text-2xl font-bold mb-6 text-center">What Our Users Say</h3>
        <div className="grid md:grid-cols-3 gap-6">
          {reviews.map((r, i) => (
            <div key={i} className="p-4 bg-[#1c1f2b] rounded shadow">
              <p className="italic">"{r.comment}"</p>
              <p className="mt-2 font-bold">- {r.name}</p>
            </div>
          ))}
        </div>
      </section>

      <footer className="mt-20 p-6 text-center text-gray-400">
        © 2016 - {new Date().getFullYear()} TrustraCapitalTrade. All rights reserved.
      </footer>
    </div>
  );
}
