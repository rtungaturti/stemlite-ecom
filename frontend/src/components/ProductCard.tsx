import { Link } from 'react-router-dom'
import { ShoppingCart, Heart, Star } from 'lucide-react'
import { useCart } from '../context/CartContext'
import { useAuth } from '../context/AuthContext'
import { api } from '../api'
import { useState } from 'react'

interface Props {
  product: {
    product_id: number; name: string; price: number
    image_url: string; category: string; stock_quantity: number
    avg_rating?: number; review_count?: number
  }
}

export default function ProductCard({ product }: Props) {
  const { addToCart } = useCart()
  const { user } = useAuth()
  const [added, setAdded] = useState(false)
  const [wished, setWished] = useState(false)

  const handleAdd = async (e: React.MouseEvent) => {
    e.preventDefault()
    if (!user) { window.location.href = '/login'; return }
    await addToCart(product.product_id)
    setAdded(true)
    setTimeout(() => setAdded(false), 1500)
  }

  const handleWish = async (e: React.MouseEvent) => {
    e.preventDefault()
    if (!user) { window.location.href = '/login'; return }
    await api.post('/wishlist', { product_id: product.product_id })
    setWished(w => !w)
  }

  const inStock = product.stock_quantity > 0

  return (
    <Link to={`/product/${product.product_id}`} className="group bg-white rounded-xl border border-gray-100 hover:border-blue-200 hover:shadow-md transition-all overflow-hidden flex flex-col">
      <div className="relative aspect-square overflow-hidden bg-gray-50">
        <img
          src={product.image_url}
          alt={product.name}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          onError={e => { (e.target as HTMLImageElement).src = `https://via.placeholder.com/300/e2e8f0/64748b?text=${encodeURIComponent(product.name.slice(0,8))}` }}
        />
        {!inStock && (
          <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
            <span className="bg-white text-gray-800 text-xs font-semibold px-3 py-1 rounded-full">Out of stock</span>
          </div>
        )}
        <button onClick={handleWish} className={`absolute top-2 right-2 p-1.5 rounded-full bg-white shadow transition-colors ${wished ? 'text-red-500' : 'text-gray-400 hover:text-red-400'}`}>
          <Heart size={14} fill={wished ? 'currentColor' : 'none'} />
        </button>
        <span className="absolute top-2 left-2 text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full font-medium">{product.category}</span>
      </div>

      <div className="p-3 flex flex-col flex-1 gap-2">
        <h3 className="text-sm font-medium text-gray-900 line-clamp-2 leading-snug">{product.name}</h3>

        {product.avg_rating && (
          <div className="flex items-center gap-1">
            <Star size={12} className="text-amber-400" fill="currentColor" />
            <span className="text-xs text-gray-500">{Number(product.avg_rating).toFixed(1)} ({product.review_count})</span>
          </div>
        )}

        <div className="flex items-center justify-between mt-auto pt-2 border-t border-gray-50">
          <span className="font-bold text-gray-900">Rs. {product.price.toLocaleString('en-IN')}</span>
          <button
            onClick={handleAdd}
            disabled={!inStock}
            className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
              added ? 'bg-green-500 text-white' :
              inStock ? 'bg-blue-600 text-white hover:bg-blue-700' :
              'bg-gray-100 text-gray-400 cursor-not-allowed'
            }`}
          >
            <ShoppingCart size={12} />
            {added ? 'Added!' : 'Add'}
          </button>
        </div>
      </div>
    </Link>
  )
}
