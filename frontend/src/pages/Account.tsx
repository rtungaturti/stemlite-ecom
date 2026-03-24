import { useEffect, useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '../api'
import { useAuth } from '../context/AuthContext'
import { Package, MapPin, Bell, LogOut, ChevronDown, ChevronUp, Plus, CheckCircle } from 'lucide-react'

const tabs = ['orders', 'addresses', 'privacy'] as const
type Tab = typeof tabs[number]

export default function Account() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [tab, setTab] = useState<Tab>('orders')
  const [expandedOrder, setExpandedOrder] = useState<string | null>(null)
  const [showAddrForm, setShowAddrForm] = useState(false)
  const qc = useQueryClient()

  useEffect(() => { if (!user) navigate('/login') }, [user])

  const { data: orders } = useQuery({
    queryKey: ['orders'],
    queryFn: () => api.get('/orders').then(r => r.data),
    enabled: !!user && tab === 'orders',
  })

  const { data: addresses } = useQuery({
    queryKey: ['addresses'],
    queryFn: () => api.get('/addresses').then(r => r.data),
    enabled: !!user && tab === 'addresses',
  })

  const { data: consent } = useQuery({
    queryKey: ['consent'],
    queryFn: () => api.get('/consent').then(r => r.data),
    enabled: !!user && tab === 'privacy',
  })

  const toggleConsent = useMutation({
    mutationFn: (type: string) => api.put(`/consent/${type}`, {}),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['consent'] }),
  })

  const addAddress = useMutation({
    mutationFn: (addr: any) => api.post('/addresses', addr),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['addresses'] }); setShowAddrForm(false) },
  })

  const statusColor: Record<string, string> = {
    pending: 'bg-yellow-100 text-yellow-700',
    confirmed: 'bg-blue-100 text-blue-700',
    shipped: 'bg-purple-100 text-purple-700',
    delivered: 'bg-green-100 text-green-700',
    cancelled: 'bg-red-100 text-red-700',
  }

  const consentLabels: Record<string, string> = {
    marketing_email: 'Marketing Emails',
    marketing_sms: 'Marketing SMS',
    data_sharing: 'Data Sharing with Partners',
    personalized_ads: 'Personalised Ads',
  }

  if (!user) return null

  return (
    <div className="max-w-4xl mx-auto px-4 py-6">
      {/* Profile header */}
      <div className="bg-gradient-to-r from-blue-600 to-blue-700 rounded-2xl p-6 text-white mb-6 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 bg-white/20 rounded-full flex items-center justify-center text-2xl font-bold">
            {user.full_name[0].toUpperCase()}
          </div>
          <div>
            <h1 className="text-xl font-bold">{user.full_name}</h1>
            <p className="text-blue-100 text-sm">{user.email}</p>
          </div>
        </div>
        <button onClick={() => { logout(); navigate('/') }} className="flex items-center gap-1 text-blue-100 hover:text-white text-sm">
          <LogOut size={14} /> Sign out
        </button>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-gray-100 p-1 rounded-xl mb-6">
        {[
          { key: 'orders', icon: Package, label: 'My Orders' },
          { key: 'addresses', icon: MapPin, label: 'Addresses' },
          { key: 'privacy', icon: Bell, label: 'Privacy' },
        ].map(({ key, icon: Icon, label }) => (
          <button key={key} onClick={() => setTab(key as Tab)}
            className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-medium transition-all ${tab === key ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}>
            <Icon size={15} /> {label}
          </button>
        ))}
      </div>

      {/* Orders */}
      {tab === 'orders' && (
        <div className="space-y-3">
          {!orders?.length ? (
            <div className="text-center py-12">
              <Package size={40} className="text-gray-200 mx-auto mb-3" />
              <p className="text-gray-500">No orders yet</p>
              <Link to="/" className="mt-3 inline-block text-sm text-blue-600 hover:underline">Start shopping</Link>
            </div>
          ) : orders.map((o: any) => (
            <div key={o.order_id} className="bg-white border border-gray-100 rounded-xl overflow-hidden">
              <div className="flex items-center justify-between p-4 cursor-pointer" onClick={() => setExpandedOrder(expandedOrder === o.order_id ? null : o.order_id)}>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-medium text-gray-800">{o.order_id}</span>
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${statusColor[o.order_status] || 'bg-gray-100 text-gray-600'}`}>
                      {o.order_status}
                    </span>
                  </div>
                  <div className="text-xs text-gray-400 mt-0.5">{new Date(o.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}</div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-bold text-gray-900">Rs. {Number(o.total_amount).toLocaleString('en-IN')}</span>
                  {expandedOrder === o.order_id ? <ChevronUp size={16} className="text-gray-400" /> : <ChevronDown size={16} className="text-gray-400" />}
                </div>
              </div>
              {expandedOrder === o.order_id && (
                <div className="border-t border-gray-50 px-4 pb-4 pt-3 text-sm text-gray-600 grid grid-cols-2 gap-2">
                  <div><span className="text-gray-400">Payment</span><div className="font-medium text-gray-800 capitalize">{o.payment_method}</div></div>
                  {o.city && <div><span className="text-gray-400">Delivery to</span><div className="font-medium text-gray-800">{o.city}, {o.state}</div></div>}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Addresses */}
      {tab === 'addresses' && (
        <div className="space-y-3">
          {addresses?.map((a: any) => (
            <div key={a.address_id} className="bg-white border border-gray-100 rounded-xl p-4">
              <div className="flex items-start justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-gray-800">{a.full_name}</span>
                    <span className="text-xs bg-gray-100 text-gray-500 px-2 py-0.5 rounded-full capitalize">{a.address_type}</span>
                    {a.is_default ? <span className="text-xs bg-blue-100 text-blue-600 px-2 py-0.5 rounded-full">Default</span> : null}
                  </div>
                  <p className="text-sm text-gray-500 mt-1">{a.address_line1}{a.address_line2 ? `, ${a.address_line2}` : ''}</p>
                  <p className="text-sm text-gray-500">{a.city}, {a.state} - {a.pincode}</p>
                  <p className="text-sm text-gray-500">+91 {a.mobile_no}</p>
                </div>
              </div>
            </div>
          ))}

          <button onClick={() => setShowAddrForm(s => !s)} className="w-full border-2 border-dashed border-gray-200 rounded-xl py-4 text-sm text-gray-400 hover:border-blue-300 hover:text-blue-500 flex items-center justify-center gap-2 transition-colors">
            <Plus size={16} /> Add New Address
          </button>

          {showAddrForm && <AddressForm onSubmit={(d) => addAddress.mutate(d)} loading={addAddress.isPending} />}
        </div>
      )}

      {/* Privacy / Consent */}
      {tab === 'privacy' && (
        <div className="space-y-4">
          <div className="bg-blue-50 border border-blue-100 rounded-xl p-4 text-sm text-blue-700">
            <strong>DPDP Act 2023  Your Data Rights</strong>
            <p className="mt-1 text-blue-600">You can control how Stemlite uses your personal data. Withdrawal of consent takes effect immediately.</p>
          </div>
          {consent?.map((c: any) => (
            <div key={c.consent_id} className="bg-white border border-gray-100 rounded-xl p-4 flex items-center justify-between">
              <div>
                <div className="font-medium text-gray-800">{consentLabels[c.consent_type] || c.consent_type}</div>
                <div className="text-xs text-gray-400 mt-0.5">Last updated: {new Date(c.updated_at).toLocaleDateString('en-IN')}</div>
              </div>
              <button
                onClick={() => toggleConsent.mutate(c.consent_type)}
                className={`relative w-12 h-6 rounded-full transition-colors ${c.consent_given ? 'bg-blue-600' : 'bg-gray-200'}`}
              >
                <span className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform ${c.consent_given ? 'translate-x-6' : ''}`} />
              </button>
            </div>
          ))}
          {!consent?.length && (
            <p className="text-center text-gray-400 text-sm py-8">No consent records yet. They will appear after you interact with the platform.</p>
          )}
        </div>
      )}
    </div>
  )
}

function AddressForm({ onSubmit, loading }: { onSubmit: (d: any) => void; loading: boolean }) {
  const [form, setForm] = useState({
    address_type: 'shipping', full_name: '', mobile_no: '',
    address_line1: '', address_line2: '', city: '', state: '',
    pincode: '', landmark: '', is_default: false,
  })
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm(f => ({ ...f, [k]: e.target.value }))

  return (
    <form onSubmit={e => { e.preventDefault(); onSubmit(form) }} className="bg-gray-50 rounded-xl p-4 space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="text-xs font-medium text-gray-600">Type</label>
          <select value={form.address_type} onChange={set('address_type')} className="w-full mt-1 px-3 py-2 border border-gray-200 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500">
            <option value="shipping">Shipping</option>
            <option value="billing">Billing</option>
          </select>
        </div>
        <div>
          <label className="text-xs font-medium text-gray-600">Full Name *</label>
          <input required value={form.full_name} onChange={set('full_name')} placeholder="Raj Kumar" className="w-full mt-1 px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
        </div>
      </div>
      {[
        ['mobile_no','Mobile *','tel','9876543210'],
        ['address_line1','Address Line 1 *','text','House/Flat/Building'],
        ['address_line2','Address Line 2','text','Area/Colony'],
        ['city','City *','text','Bengaluru'],
        ['state','State *','text','Karnataka'],
        ['pincode','Pincode *','text','560001'],
        ['landmark','Landmark','text','Near Metro Station'],
      ].map(([key, label, type, ph]) => (
        <div key={key}>
          <label className="text-xs font-medium text-gray-600">{label}</label>
          <input type={type} required={label.includes('*')} value={(form as any)[key]} onChange={set(key)} placeholder={ph}
            className="w-full mt-1 px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
        </div>
      ))}
      <label className="flex items-center gap-2 text-sm text-gray-600 cursor-pointer">
        <input type="checkbox" checked={form.is_default} onChange={e => setForm(f => ({ ...f, is_default: e.target.checked }))} className="accent-blue-600" />
        Set as default address
      </label>
      <button type="submit" disabled={loading} className="w-full py-2.5 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-50">
        {loading ? 'Saving...' : 'Save Address'}
      </button>
    </form>
  )
}
