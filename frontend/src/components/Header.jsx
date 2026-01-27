import { useAuth } from '@/hooks/useAuth'
import { Link } from 'react-router-dom'

export default function Header() {
  const { user, logout } = useAuth()

  return (
    <header className="bg-primary text-white shadow">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex justify-between items-center">
        <Link to="/" className="text-2xl font-bold">
          TrustraCapital
        </Link>

        {user ? (
          <div className="flex items-center gap-6">
            <span className="text-sm">
              {user.email} • <strong>${user.balance?.toFixed(2) || '0.00'}</strong>
            </span>
            <button
              onClick={logout}
              className="px-4 py-2 bg-white text-primary rounded-md hover:bg-gray-100 transition"
            >
              Logout
            </button>
          </div>
        ) : (
          <div className="flex gap-4">
            <Link to="/login" className="hover:underline">Login</Link>
            <Link to="/register" className="hover:underline">Register</Link>
          </div>
        )}
      </div>
    </header>
  )
      }
