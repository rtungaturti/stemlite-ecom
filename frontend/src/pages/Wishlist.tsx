import { useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../api'
import { useAuth } from '../context/AuthContext'
import { useCart } from '../context/CartContext'
import { Heart, ShoppingCart, Trash2 } from 'lucide-react'

export default function Wishlist() {
  const { user } = useAuth()
  const { addToCart } = useCart()
  const navigate = useNavigate()
  const qc = useQueryClient()

  useEffect(() => { if (!user) navigate('/login') }, [user])

  const { data: items, refetch } = useQuery({
    queryKey: ['wishlist'],
    queryFn: () => api.get('/wishlist').then(r => r.data),
    enabled: !!user,
  })

  const handleRemove = async (product_id: number) => {
    await api.post('/wishlist', { product_id })
    refetch()
  }

  const handleAddToCart = async (product_id: number) => {
    await addToCart(product_id)
  }

  if (!user) return null

  return (
    <div className="max-w-5xl mx-auto px-4 py-6">
      <h1 className="text-2xl font-bold text-gray-900 mb-6">My Wishlist</h1>

      {!items?.length ? (
        <div className="text-center py-16">
          <Heart size={48} className="text-gray-200 mx-auto mb-4" />
          <p className="text-gray-500 mb-4">Your wishlist is empty</p>
          <Link to="/" className="inline-block px-6 py-2 bg-blue-600 text-white rounded-lg font-medium text-sm">Browse Products</Link>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {items.map((item: any) => (
            <div key={item.wishlist_id} className="bg-white border border-gray-100 rounded-xl overflow-hidden hover:shadow-sm transition-shadow">
              <Link to={`/product/${item.product_id}`} className="block aspect-square bg-gray-50 overflow-hidden">
                <img src={item.image_url} alt={item.name} className="w-full h-full object-cover hover:scale-105 transition-transform"
                  onError={e => { (e.target as HTMLImageElement).src = 'https://via.placeholder.com/300/e2e8f0/64748b?text=Img' }} />
              </Link>
              <div className="p-3">
                <Link to={`/product/${item.product_id}`} className="text-sm font-medium text-gray-900 hover:text-blue-600 line-clamp-2">{item.name}</Link>
                <div className="font-bold text-gray-900 mt-1 mb-2">Rs. {item.price.toLocaleString('en-IN')}</div>
                <div className="flex gap-2">
                  <button onClick={() => handleAddToCart(item.product_id)} disabled={!item.stock_quantity}
                    className="flex-1 flex items-center justify-center gap-1 py-1.5 bg-blue-600 text-white rounded-lg text-xs font-medium hover:bg-blue-700 disabled:bg-gray-100 disabled:text-gray-400">
                    <ShoppingCart size={12} /> Add to Cart
                  </button>
                  <button onClick={() => handleRemove(item.product_id)} className="p-1.5 border border-gray-200 rounded-lg text-red-400 hover:bg-red-50 hover:border-red-200">
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
