import { createContext, useContext, useState, useCallback, ReactNode } from 'react'
import { api } from '../api'
import { useAuth } from './AuthContext'

interface CartItem {
  cart_id: number; product_id: number; quantity: number
  name: string; price: number; image_url: string; stock_quantity: number
}
interface CartCtx {
  items: CartItem[]; subtotal: number; itemCount: number
  loading: boolean
  fetchCart: () => void
  addToCart: (product_id: number, qty?: number) => Promise<void>
  updateQty: (product_id: number, qty: number) => Promise<void>
  removeItem: (product_id: number) => Promise<void>
}

const CartContext = createContext<CartCtx>({} as CartCtx)

export function CartProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const [items, setItems] = useState<CartItem[]>([])
  const [subtotal, setSubtotal] = useState(0)
  const [loading, setLoading] = useState(false)

  const fetchCart = useCallback(async () => {
    if (!user) { setItems([]); setSubtotal(0); return }
    try {
      setLoading(true)
      const { data } = await api.get('/cart')
      setItems(data.items); setSubtotal(data.subtotal)
    } catch { /* ignore */ } finally { setLoading(false) }
  }, [user])

  const addToCart = async (product_id: number, qty = 1) => {
    await api.post('/cart', { product_id, quantity: qty })
    await fetchCart()
  }

  const updateQty = async (product_id: number, qty: number) => {
    await api.put(`/cart/${product_id}`, { quantity: qty })
    await fetchCart()
  }

  const removeItem = async (product_id: number) => {
    await api.delete(`/cart/${product_id}`)
    await fetchCart()
  }

  return (
    <CartContext.Provider value={{
      items, subtotal, itemCount: items.length,
      loading, fetchCart, addToCart, updateQty, removeItem
    }}>
      {children}
    </CartContext.Provider>
  )
}

export const useCart = () => useContext(CartContext)
