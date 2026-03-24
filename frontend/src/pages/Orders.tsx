import { useSearchParams, Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { api } from '../api'
import { CheckCircle, Package, ArrowRight } from 'lucide-react'
import Account from './Account'

export default function Orders() {
  const [params] = useSearchParams()
  const successId = params.get('success')

  if (successId) {
    return (
      <div className="max-w-md mx-auto px-4 py-16 text-center">
        <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
          <CheckCircle size={40} className="text-green-500" />
        </div>
        <h1 className="text-2xl font-bold text-gray-900 mb-2">Order Placed!</h1>
        <p className="text-gray-500 mb-2">Your order has been confirmed.</p>
        <p className="font-mono text-sm bg-gray-100 rounded-lg px-4 py-2 inline-block text-gray-700 mb-6">{successId}</p>
        <div className="flex gap-3 justify-center">
          <Link to="/account" className="flex items-center gap-2 px-5 py-2.5 bg-blue-600 text-white rounded-xl font-medium text-sm hover:bg-blue-700">
            <Package size={16} /> View Orders
          </Link>
          <Link to="/" className="flex items-center gap-2 px-5 py-2.5 border border-gray-200 text-gray-600 rounded-xl font-medium text-sm hover:bg-gray-50">
            Continue Shopping <ArrowRight size={16} />
          </Link>
        </div>
      </div>
    )
  }

  return <Account />
}
