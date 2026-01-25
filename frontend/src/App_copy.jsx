import { BrowserRouter, Routes, Route, Link, useNavigate } from 'react-router-dom'
import { useState, useEffect } from 'react'
import Login from './components/Login'
import Register from './components/Register'
import Dashboard from './components/Dashboard'
import Terms from './components/Terms'
import Privacy from './components/Privacy'
import './index.css'

export default function App() {
  const [token, setToken] = useState(localStorage.getItem('token') || null)

  return (
    <BrowserRouter>
      <div className="min-h-screen bg-[#0a0e17] text-gray-100 font-sans">
        <Routes>
          <Route path="/" element={<Landing token={token} setToken={setToken} />} />
          <Route path="/login" element={<Login setToken={setToken} />} />
          <Route path="/register" element={<Register setToken={setToken} />} />
          <Route path="/dashboard" element={token ? <Dashboard token={token} /> : <Login setToken={setToken} />} />
          <Route path="/terms" element={<Terms />} />
          <Route path="/privacy" element={<Privacy />} />
        </Routes>
      </div>
    </BrowserRouter>
  )
}

// ────────────────────────────────────────────────
// Landing Page (production version)
// ────────────────────────────────────────────────
function Landing({ token, setToken }) {
  const navigate = useNavigate()
  const [btcPrice, setBtcPrice] = useState(null)
  const [btcChange, setBtcChange] = useState(null)
  const [priceStatus, setPriceStatus] = useState('syncing')

  useEffect(() => {
    const fetchPrice = async () => {
      try {
        const res = await fetch(
          'https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=usd&include_24hr_change=true',
          { cache: 'no-store' }
        )
        if (!res.ok) throw new Error('fetch failed')
        const data = await res.json()

        if (data.bitcoin?.usd) {
          setBtcPrice(data.bitcoin.usd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }))
          setBtcChange(data.bitcoin.usd_24h_change?.toFixed(2))
          setPriceStatus('live')
        }
      } catch {
        setPriceStatus('unavailable')
      }
    }

    fetchPrice()
    const interval = setInterval(fetchPrice, 30000)
    return () => clearInterval(interval)
  }, [])

  return (
    <>
      {/* Navbar */}
      <nav className="fixed top-0 w-full z-50 bg-[#0f1622]/95 backdrop-blur-xl border-b border-gray-800/50">
        <div className="max-w-7xl mx-auto px-6 py-5 flex justify-between items-center">
          <Link to="/" className="text-3xl font-extrabold text-cyan-400 tracking-tight">
            TrustraCapitalTrade
          </Link>

          <div className="flex items-center gap-8">
            {!token ? (
              <>
                <Link to="/login" className="hover:text-cyan-300 transition-colors font-medium">Sign In</Link>
                <Link
                  to="/register"
                  className="bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 px-7 py-2.5 rounded-lg font-semibold shadow-md transition-all"
                >
                  Sign Up
                </Link>
              </>
            ) : (
              <>
                <Link to="/dashboard" className="hover:text-cyan-300 transition-colors font-medium">Dashboard</Link>
                <button 
                  onClick={() => {
                    localStorage.removeItem('token')
                    setToken(null)
                    navigate('/')
                  }}
                  className="text-red-400 hover:text-red-300 transition-colors font-medium"
                >
                  Logout
                </button>
              </>
            )}
          </div>
        </div>
      </nav>

      {/* Hero + Price */}
      <div className="pt-28 pb-20 px-6 max-w-7xl mx-auto text-center">
        {/* Bitcoin Price */}
        <div className="inline-flex items-center gap-6 bg-gray-900/80 backdrop-blur-lg px-10 py-5 rounded-2xl border border-cyan-900/50 mb-12 shadow-2xl">
          <span className="text-2xl font-bold text-cyan-400">Bitcoin Live:</span>
          {priceStatus === 'live' ? (
            <>
              <span className="text-4xl font-black text-green-400 tracking-tight">
                ${btcPrice}
              </span>
              <span className={`text-lg font-medium ${btcChange >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                {btcChange >= 0 ? '+' : ''}{btcChange}%
              </span>
            </>
          ) : priceStatus === 'unavailable' ? (
            <span className="text-red-400">Price feed unavailable</span>
          ) : (
            <span className="text-gray-400 animate-pulse">Syncing...</span>
          )}
          <span className="text-sm text-gray-500">Live • 30s refresh</span>
        </div>

        <h1 className="text-5xl md:text-7xl font-extrabold mb-6 bg-gradient-to-r from-cyan-400 via-blue-500 to-indigo-500 bg-clip-text text-transparent leading-tight">
          TrustraCapitalTrade
        </h1>

        <p className="text-xl md:text-2xl text-gray-300 mb-8 font-medium">
          Institutional-Grade Crypto Strategies
        </p>

        <p className="text-lg md:text-xl text-gray-400 mb-12 max-w-4xl mx-auto">
          Advanced digital asset portfolio management built for disciplined, risk-controlled growth.
        </p>

        {/* Tiers */}
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-8 mb-16">
          {tiers.map((tier, i) => (
            <div
              key={tier.name}
              className={`bg-gray-900/80 backdrop-blur-lg p-8 rounded-2xl border ${
                i === 1 ? 'border-cyan-500 shadow-2xl shadow-cyan-900/40 scale-[1.03]' : 'border-gray-800'
              } hover:border-cyan-600/60 transition-all duration-300`}
            >
              <h3 className="text-2xl font-bold text-cyan-400 mb-4">{tier.name}</h3>
              <p className="text-3xl font-black text-green-400 mb-4">
                ${tier.min} – {tier.max || '+'}
              </p>
              <p className="text-lg text-gray-300 mb-6">
                Up to <span className="text-cyan-300 font-bold">{tier.return}</span> Monthly
              </p>
              <Link
                to="/register"
                className="block w-full bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 py-4 rounded-xl font-bold transition-all shadow-md shadow-cyan-900/30"
              >
                Get Started
              </Link>
              {i === 1 && <p className="text-cyan-400 mt-4 text-sm font-medium">Most Popular</p>}
            </div>
          ))}
        </div>

        {/* Testimonials */}
        <div className="mt-16">
          <h2 className="text-4xl font-black mb-12 text-center bg-gradient-to-r from-cyan-400 to-blue-500 bg-clip-text text-transparent">
            Member Experiences
          </h2>
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-8">
            {testimonials.map((t, i) => (
              <div
                key={i}
                className="bg-gray-900/70 backdrop-blur-lg p-6 rounded-2xl border border-gray-800 hover:border-cyan-600/50 transition-all duration-300"
              >
                <div className="flex items-center gap-4 mb-6">
                  <div className="w-12 h-12 rounded-full bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center text-white font-bold text-xl">
                    {t.name[0]}
                  </div>
                  <div>
                    <h4 className="font-bold">{t.name}</h4>
                    <p className="text-sm text-gray-500">{t.location}</p>
                  </div>
                </div>
                <p className="text-gray-300 italic mb-4">“{t.text}”</p>
                <div className="text-yellow-400 text-xl">★★★★★</div>
              </div>
            ))}
          </div>
        </div>

        {/* Disclaimer */}
        <div className="mt-24 text-sm text-gray-600 max-w-4xl mx-auto leading-relaxed border-t border-gray-800 pt-10 text-center">
          Cryptocurrency investments involve substantial risk and may result in partial or total loss of capital. Past performance is not indicative of future results. All projected returns are estimates and not guarantees.
        </div>
      </div>
    </>
  )
}

// Tiers & Testimonials data
const tiers = [
  { name: 'Starter', min: '50', max: '999', return: '8%' },
  { name: 'Pro', min: '1000', max: '4999', return: '15%' },
  { name: 'Premium', min: '5000', max: '9999', return: '50%' },
  { name: 'Elite', min: '10000', max: '+', return: '80%' }
]

const testimonials = [
  { name: 'John D.', location: 'USA', text: 'Better than most platforms I’ve tried. Withdrawals always on time.' },
  { name: 'Sara L.', location: 'UK', text: 'Scaled from Starter to Pro with consistent performance.' },
  { name: 'Alex P.', location: 'Canada', text: 'Professional platform with clear reporting.' },
  { name: 'Maria R.', location: 'Germany', text: 'Transparent system and responsive support.' }
]
