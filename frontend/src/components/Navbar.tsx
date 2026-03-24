import { Link, useNavigate } from 'react-router-dom'
import { ShoppingCart, Heart, User, LogOut, Search, Package } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useCart } from '../context/CartContext'
import { useState } from 'react'

export default function Navbar() {
  const { user, logout } = useAuth()
  const { itemCount } = useCart()
  const navigate = useNavigate()
  const [search, setSearch] = useState('')

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    if (search.trim()) navigate(`/?search=${encodeURIComponent(search.trim())}`)
  }

  return (
    <header className="bg-white border-b border-gray-200 sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 h-16 flex items-center gap-4">
        <Link to="/" className="flex items-center gap-2 shrink-0">
          <Package className="text-blue-600" size={24} />
          <span className="font-bold text-xl text-blue-600 hidden sm:block">Stemlite</span>
        </Link>

        <form onSubmit={handleSearch} className="flex-1 max-w-xl">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search products..."
              className="w-full pl-9 pr-4 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-gray-50"
            />
          </div>
        </form>

        <nav className="flex items-center gap-1 ml-auto">
          {user ? (
            <>
              <Link to="/wishlist" className="p-2 rounded-lg hover:bg-gray-100 text-gray-600" title="Wishlist">
                <Heart size={20} />
              </Link>
              <Link to="/cart" className="relative p-2 rounded-lg hover:bg-gray-100 text-gray-600" title="Cart">
                <ShoppingCart size={20} />
                {itemCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 bg-blue-600 text-white text-xs rounded-full w-4 h-4 flex items-center justify-center font-bold">
                    {itemCount > 9 ? '9+' : itemCount}
                  </span>
                )}
              </Link>
              <Link to="/account" className="p-2 rounded-lg hover:bg-gray-100 text-gray-600" title="Account">
                <User size={20} />
              </Link>
              <button onClick={() => { logout(); navigate('/') }} className="p-2 rounded-lg hover:bg-gray-100 text-gray-400" title="Logout">
                <LogOut size={20} />
              </button>
              <span className="text-sm text-gray-600 hidden md:block ml-1">{user.full_name.split(' ')[0]}</span>
            </>
          ) : (
            <div className="flex gap-2">
              <Link to="/login" className="px-4 py-2 text-sm text-blue-600 hover:bg-blue-50 rounded-lg font-medium">Login</Link>
              <Link to="/register" className="px-4 py-2 text-sm bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700">Sign up</Link>
            </div>
          )}
        </nav>
      </div>
    </header>
  )
}
