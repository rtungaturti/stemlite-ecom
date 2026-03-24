import { useQuery } from '@tanstack/react-query'
import { useSearchParams } from 'react-router-dom'
import { api } from '../api'
import ProductCard from '../components/ProductCard'
import { useState } from 'react'
import { SlidersHorizontal } from 'lucide-react'

export default function Home() {
  const [params, setParams] = useSearchParams()
  const [sort, setSort] = useState('created_at')
  const [sortOrder, setSortOrder] = useState('desc')
  const category = params.get('category') || ''
  const search = params.get('search') || ''

  const { data: cats } = useQuery({
    queryKey: ['categories'],
    queryFn: () => api.get('/products/categories').then(r => r.data),
  })

  const { data, isLoading } = useQuery({
    queryKey: ['products', category, search, sort, sortOrder],
    queryFn: () => api.get('/products', {
      params: { category: category || undefined, search: search || undefined, sort, order: sortOrder, limit: 24 }
    }).then(r => r.data),
  })

  const setCategory = (cat: string) => {
    const next = new URLSearchParams(params)
    if (cat) next.set('category', cat); else next.delete('category')
    next.delete('search')
    setParams(next)
  }

  return (
    <div className="max-w-7xl mx-auto px-4 py-6">
      {/* Hero */}
      {!category && !search && (
        <div className="bg-gradient-to-r from-blue-600 to-blue-700 rounded-2xl p-8 mb-8 text-white">
          <div className="max-w-lg">
            <h1 className="text-3xl font-bold mb-2">Welcome to Stemlite</h1>
            <p className="text-blue-100 mb-4">Premium products at unbeatable prices. Fast delivery across India.</p>
            <button onClick={() => setCategory('')} className="bg-white text-blue-600 px-6 py-2 rounded-lg font-semibold hover:bg-blue-50 transition-colors">
              Shop Now
            </button>
          </div>
        </div>
      )}

      {/* Category pills */}
      <div className="flex gap-2 flex-wrap mb-6">
        <button
          onClick={() => setCategory('')}
          className={`px-4 py-2 rounded-full text-sm font-medium transition-colors ${!category ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
        >
          All
        </button>
        {cats?.map((c: any) => (
          <button
            key={c.category}
            onClick={() => setCategory(c.category)}
            className={`px-4 py-2 rounded-full text-sm font-medium transition-colors ${category === c.category ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
          >
            {c.category} <span className="opacity-60 text-xs">({c.count})</span>
          </button>
        ))}
      </div>

      {/* Toolbar */}
      <div className="flex items-center justify-between mb-4">
        <h2 className="font-semibold text-gray-800">
          {search ? `Results for "${search}"` : category || 'All products'}
          {data && <span className="text-gray-400 font-normal text-sm ml-2">({data.total} items)</span>}
        </h2>
        <div className="flex items-center gap-2 text-sm">
          <SlidersHorizontal size={14} className="text-gray-400" />
          <select value={`${sort}:${sortOrder}`} onChange={e => { const [s,o] = e.target.value.split(':'); setSort(s); setSortOrder(o) }}
            className="border border-gray-200 rounded-lg px-2 py-1 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500">
            <option value="created_at:desc">Newest</option>
            <option value="price:asc">Price: Low to High</option>
            <option value="price:desc">Price: High to Low</option>
            <option value="name:asc">Name A-Z</option>
          </select>
        </div>
      </div>

      {/* Grid */}
      {isLoading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {[...Array(8)].map((_, i) => (
            <div key={i} className="bg-gray-100 rounded-xl aspect-square animate-pulse" />
          ))}
        </div>
      ) : data?.products?.length ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {data.products.map((p: any) => <ProductCard key={p.product_id} product={p} />)}
        </div>
      ) : (
        <div className="text-center py-16 text-gray-400">
          <p className="text-lg">No products found</p>
          <button onClick={() => setCategory('')} className="mt-3 text-blue-600 text-sm hover:underline">Clear filters</button>
        </div>
      )}
    </div>
  )
}
