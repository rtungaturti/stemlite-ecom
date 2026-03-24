import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useCart } from '../context/CartContext'
import { useAuth } from '../context/AuthContext'
import { useQuery } from '@tanstack/react-query'
import { api } from '../api'
import { Trash2, Plus, Minus, ShoppingBag, ArrowRight } from 'lucide-react'

export default function Cart() {
  const { items, subtotal, fetchCart, updateQty, removeItem, loading } = useCart()
  const { user } = useAuth()
  const navigate = useNavigate()
  const [placing, setPlacing] = useState(false)
  const [selectedAddr, setSelectedAddr] = useState<number | null>(null)
  const [payMethod, setPayMethod] = useState('upi')
  const [showCheckout, setShowCheckout] = useState(false)

  const { data: addresses } = useQuery({
    queryKey: ['addresses'],
    queryFn: () => api.get('/addresses').then(r => r.data),
    enabled: !!user,
  })

  useEffect(() => { fetchCart() }, [])

  useEffect(() => {
    if (addresses?.length) setSelectedAddr(addresses.find((a: any) => a.is_default)?.address_id || addresses[0].address_id)
  }, [addresses])

  const handlePlaceOrder = async () => {
    if (!selectedAddr) { alert('Please select a delivery address'); return }
    setPlacing(true)
    try {
      const { data } = await api.post('/orders', {
        shipping_address_id: selectedAddr,
        billing_address_id: selectedAddr,
        payment_method: payMethod,
      })
      navigate(`/orders?success=${data.order_id}`)
    } catch (err: any) {
      alert(err.response?.data?.detail || 'Order failed')
    } finally { setPlacing(false) }
  }

  if (!user) return (
    <div className="max-w-xl mx-auto px-4 py-16 text-center">
      <ShoppingBag size={48} className="text-gray-200 mx-auto mb-4" />
      <h2 className="text-xl font-semibold text-gray-700 mb-2">Sign in to view your cart</h2>
      <Link to="/login" className="inline-block mt-2 px-6 py-2 bg-blue-600 text-white rounded-lg font-medium">Login</Link>
    </div>
  )

  if (loading) return <div className="max-w-4xl mx-auto px-4 py-8 text-center text-gray-400">Loading cart...</div>

  if (!items.length) return (
    <div className="max-w-xl mx-auto px-4 py-16 text-center">
      <ShoppingBag size={48} className="text-gray-200 mx-auto mb-4" />
      <h2 className="text-xl font-semibold text-gray-700 mb-2">Your cart is empty</h2>
      <p className="text-gray-400 mb-6">Add some products and they will show up here</p>
      <Link to="/" className="inline-block px-6 py-2 bg-blue-600 text-white rounded-lg font-medium">Shop Now</Link>
    </div>
  )

  const shipping = subtotal >= 499 ? 0 : 49
  const total = subtotal + shipping

  return (
    <div className="max-w-5xl mx-auto px-4 py-6">
      <h1 className="text-2xl font-bold text-gray-900 mb-6">Shopping Cart ({items.length} items)</h1>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Items */}
        <div className="lg:col-span-2 space-y-3">
          {items.map(item => (
            <div key={item.cart_id} className="bg-white border border-gray-100 rounded-xl p-4 flex gap-4">
              <Link to={`/product/${item.product_id}`} className="shrink-0 w-20 h-20 bg-gray-50 rounded-lg overflow-hidden">
                <img src={item.image_url} alt={item.name} className="w-full h-full object-cover"
                  onError={e => { (e.target as HTMLImageElement).src = 'https://via.placeholder.com/80/e2e8f0/64748b?text=Img' }} />
              </Link>
              <div className="flex-1 min-w-0">
                <Link to={`/product/${item.product_id}`} className="font-medium text-gray-900 text-sm hover:text-blue-600 line-clamp-2">{item.name}</Link>
                <div className="font-bold text-blue-600 mt-1">Rs. {item.price.toLocaleString('en-IN')}</div>
                <div className="flex items-center gap-3 mt-2">
                  <div className="flex items-center border border-gray-200 rounded-lg overflow-hidden">
                    <button onClick={() => updateQty(item.product_id, item.quantity - 1)} className="px-2 py-1 hover:bg-gray-100">
                      <Minus size={12} />
                    </button>
                    <span className="px-3 py-1 text-sm font-medium">{item.quantity}</span>
                    <button onClick={() => updateQty(item.product_id, item.quantity + 1)} disabled={item.quantity >= item.stock_quantity} className="px-2 py-1 hover:bg-gray-100 disabled:opacity-30">
                      <Plus size={12} />
                    </button>
                  </div>
                  <button onClick={() => removeItem(item.product_id)} className="text-red-400 hover:text-red-600 p-1">
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
              <div className="text-right font-bold text-gray-900 text-sm shrink-0">
                Rs. {(item.price * item.quantity).toLocaleString('en-IN')}
              </div>
            </div>
          ))}
        </div>

        {/* Summary */}
        <div className="space-y-4">
          <div className="bg-white border border-gray-100 rounded-xl p-5">
            <h2 className="font-semibold text-gray-900 mb-4">Order Summary</h2>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between text-gray-600"><span>Subtotal</span><span>Rs. {subtotal.toLocaleString('en-IN')}</span></div>
              <div className="flex justify-between text-gray-600">
                <span>Shipping</span>
                <span className={shipping === 0 ? 'text-green-600 font-medium' : ''}>
                  {shipping === 0 ? 'FREE' : `Rs. ${shipping}`}
                </span>
              </div>
              {shipping > 0 && <p className="text-xs text-gray-400">Add Rs. {499 - subtotal} more for free shipping</p>}
              <div className="border-t border-gray-100 pt-2 flex justify-between font-bold text-gray-900 text-base">
                <span>Total</span><span>Rs. {total.toLocaleString('en-IN')}</span>
              </div>
            </div>

            <button onClick={() => setShowCheckout(s => !s)} className="w-full mt-4 bg-blue-600 text-white py-3 rounded-xl font-semibold hover:bg-blue-700 flex items-center justify-center gap-2">
              Proceed to Checkout <ArrowRight size={16} />
            </button>
          </div>

          {showCheckout && (
            <div className="bg-white border border-gray-100 rounded-xl p-5 space-y-4">
              <h3 className="font-semibold text-gray-800">Delivery Address</h3>
              {addresses?.length ? (
                <div className="space-y-2">
                  {addresses.map((a: any) => (
                    <label key={a.address_id} className={`flex gap-2 p-3 rounded-lg border cursor-pointer text-sm transition-colors ${selectedAddr === a.address_id ? 'border-blue-500 bg-blue-50' : 'border-gray-200'}`}>
                      <input type="radio" name="addr" checked={selectedAddr === a.address_id} onChange={() => setSelectedAddr(a.address_id)} className="mt-0.5 accent-blue-600" />
                      <div>
                        <div className="font-medium">{a.full_name}  {a.mobile_no}</div>
                        <div className="text-gray-500">{a.address_line1}, {a.city}, {a.state} {a.pincode}</div>
                      </div>
                    </label>
                  ))}
                </div>
              ) : (
                <Link to="/account" className="text-sm text-blue-600 hover:underline">+ Add delivery address</Link>
              )}

              <div>
                <h3 className="font-semibold text-gray-800 mb-2">Payment Method</h3>
                <div className="grid grid-cols-2 gap-2">
                  {[['upi','UPI'],['card','Card'],['netbanking','Net Banking'],['cod','Cash on Delivery']].map(([val, label]) => (
                    <label key={val} className={`flex items-center gap-2 p-2 rounded-lg border cursor-pointer text-sm ${payMethod === val ? 'border-blue-500 bg-blue-50' : 'border-gray-200'}`}>
                      <input type="radio" name="pay" value={val} checked={payMethod === val} onChange={() => setPayMethod(val)} className="accent-blue-600" />
                      {label}
                    </label>
                  ))}
                </div>
              </div>

              <button onClick={handlePlaceOrder} disabled={placing || !selectedAddr} className="w-full bg-green-600 text-white py-3 rounded-xl font-semibold hover:bg-green-700 disabled:opacity-50">
                {placing ? 'Placing Order...' : `Place Order  Rs. ${total.toLocaleString('en-IN')}`}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
