import { useParams, Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { api } from '../api'
import { useCart } from '../context/CartContext'
import { useAuth } from '../context/AuthContext'
import { useState } from 'react'
import { ShoppingCart, Heart, Star, ArrowLeft, Package, Truck, Shield } from 'lucide-react'

export default function ProductDetail() {
  const { id } = useParams()
  const { user } = useAuth()
  const { addToCart } = useCart()
  const [qty, setQty] = useState(1)
  const [adding, setAdding] = useState(false)
  const [added, setAdded] = useState(false)
  const [wished, setWished] = useState(false)
  const [rating, setRating] = useState(5)
  const [reviewText, setReviewText] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const { data: product, isLoading, refetch } = useQuery({
    queryKey: ['product', id],
    queryFn: () => api.get(`/products/${id}`).then(r => r.data),
  })

  const handleAddToCart = async () => {
    if (!user) { window.location.href = '/login'; return }
    setAdding(true)
    await addToCart(Number(id), qty)
    setAdded(true)
    setAdding(false)
    setTimeout(() => setAdded(false), 2000)
  }

  const handleWishlist = async () => {
    if (!user) { window.location.href = '/login'; return }
    await api.post('/wishlist', { product_id: Number(id) })
    setWished(w => !w)
  }

  const handleReview = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user) { window.location.href = '/login'; return }
    setSubmitting(true)
    try {
      await api.post(`/products/${id}/reviews`, { product_id: Number(id), rating, review_text: reviewText })
      setReviewText('')
      refetch()
    } catch (err: any) {
      alert(err.response?.data?.detail || 'Error submitting review')
    } finally { setSubmitting(false) }
  }

  if (isLoading) return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <div className="aspect-square bg-gray-100 rounded-2xl animate-pulse" />
        <div className="space-y-4">
          {[...Array(5)].map((_, i) => <div key={i} className="h-6 bg-gray-100 rounded animate-pulse" />)}
        </div>
      </div>
    </div>
  )

  if (!product) return <div className="text-center py-16 text-gray-400">Product not found</div>

  const inStock = product.stock_quantity > 0

  return (
    <div className="max-w-6xl mx-auto px-4 py-6">
      <Link to="/" className="inline-flex items-center gap-1 text-sm text-gray-500 hover:text-blue-600 mb-6">
        <ArrowLeft size={14} /> Back to products
      </Link>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-12">
        {/* Image */}
        <div className="bg-gray-50 rounded-2xl overflow-hidden aspect-square">
          <img
            src={product.image_url}
            alt={product.name}
            className="w-full h-full object-cover"
            onError={e => { (e.target as HTMLImageElement).src = `https://via.placeholder.com/600/e2e8f0/64748b?text=${encodeURIComponent(product.name.slice(0,8))}` }}
          />
        </div>

        {/* Info */}
        <div className="flex flex-col gap-4">
          <div>
            <span className="text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full font-medium">{product.category}</span>
            <h1 className="text-2xl font-bold text-gray-900 mt-2">{product.name}</h1>
          </div>

          {product.avg_rating && (
            <div className="flex items-center gap-2">
              <div className="flex gap-0.5">
                {[1,2,3,4,5].map(s => (
                  <Star key={s} size={16} className={s <= Math.round(product.avg_rating) ? 'text-amber-400' : 'text-gray-200'} fill="currentColor" />
                ))}
              </div>
              <span className="text-sm text-gray-500">{Number(product.avg_rating).toFixed(1)}  {product.review_count} reviews</span>
            </div>
          )}

          <div className="text-3xl font-bold text-gray-900">
            Rs. {product.price.toLocaleString('en-IN')}
          </div>

          <p className="text-gray-600 leading-relaxed">{product.description}</p>

          <div className="flex items-center gap-2 text-sm">
            <span className={`font-medium ${inStock ? 'text-green-600' : 'text-red-500'}`}>
              {inStock ? `In Stock (${product.stock_quantity} left)` : 'Out of Stock'}
            </span>
          </div>

          {inStock && (
            <div className="flex items-center gap-3">
              <div className="flex items-center border border-gray-200 rounded-lg overflow-hidden">
                <button onClick={() => setQty(q => Math.max(1, q - 1))} className="px-3 py-2 hover:bg-gray-100 font-medium">-</button>
                <span className="px-4 py-2 font-medium">{qty}</span>
                <button onClick={() => setQty(q => Math.min(product.stock_quantity, q + 1))} className="px-3 py-2 hover:bg-gray-100 font-medium">+</button>
              </div>
              <button
                onClick={handleAddToCart}
                disabled={adding}
                className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-xl font-semibold transition-all ${added ? 'bg-green-500 text-white' : 'bg-blue-600 hover:bg-blue-700 text-white'}`}
              >
                <ShoppingCart size={18} />
                {added ? 'Added to cart!' : adding ? 'Adding...' : 'Add to Cart'}
              </button>
              <button onClick={handleWishlist} className={`p-3 rounded-xl border transition-colors ${wished ? 'border-red-300 bg-red-50 text-red-500' : 'border-gray-200 text-gray-400 hover:border-red-300 hover:text-red-400'}`}>
                <Heart size={18} fill={wished ? 'currentColor' : 'none'} />
              </button>
            </div>
          )}

          <div className="grid grid-cols-3 gap-3 pt-2 border-t border-gray-100">
            {[
              { icon: Truck, label: 'Free Delivery', sub: 'Orders above Rs. 499' },
              { icon: Shield, label: 'Secure Payment', sub: 'UPI, Card, COD' },
              { icon: Package, label: 'Easy Returns', sub: '7-day return policy' },
            ].map(({ icon: Icon, label, sub }) => (
              <div key={label} className="text-center p-3 bg-gray-50 rounded-xl">
                <Icon size={18} className="text-blue-600 mx-auto mb-1" />
                <div className="text-xs font-medium text-gray-700">{label}</div>
                <div className="text-xs text-gray-400">{sub}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Reviews */}
      <div className="border-t border-gray-100 pt-8">
        <h2 className="text-xl font-bold text-gray-900 mb-6">Customer Reviews</h2>

        {user && (
          <form onSubmit={handleReview} className="bg-blue-50 rounded-xl p-5 mb-6">
            <h3 className="font-semibold text-gray-800 mb-3">Write a review</h3>
            <div className="flex gap-1 mb-3">
              {[1,2,3,4,5].map(s => (
                <button key={s} type="button" onClick={() => setRating(s)}>
                  <Star size={24} className={s <= rating ? 'text-amber-400' : 'text-gray-300'} fill="currentColor" />
                </button>
              ))}
            </div>
            <textarea
              value={reviewText}
              onChange={e => setReviewText(e.target.value)}
              placeholder="Share your experience..."
              rows={3}
              className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
            />
            <button type="submit" disabled={submitting} className="mt-2 px-5 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-50">
              {submitting ? 'Submitting...' : 'Submit Review'}
            </button>
          </form>
        )}

        {product.reviews?.length ? (
          <div className="space-y-4">
            {product.reviews.map((r: any) => (
              <div key={r.review_id} className="bg-white border border-gray-100 rounded-xl p-4">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 bg-blue-100 text-blue-700 rounded-full flex items-center justify-center text-sm font-bold">
                      {r.full_name?.[0]?.toUpperCase() || 'U'}
                    </div>
                    <span className="font-medium text-sm text-gray-800">{r.full_name}</span>
                  </div>
                  <div className="flex gap-0.5">
                    {[1,2,3,4,5].map(s => (
                      <Star key={s} size={12} className={s <= r.rating ? 'text-amber-400' : 'text-gray-200'} fill="currentColor" />
                    ))}
                  </div>
                </div>
                {r.review_text && <p className="text-sm text-gray-600">{r.review_text}</p>}
                <p className="text-xs text-gray-400 mt-1">{new Date(r.created_at).toLocaleDateString('en-IN')}</p>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-gray-400 text-sm">No reviews yet. Be the first to review!</p>
        )}
      </div>
    </div>
  )
}
