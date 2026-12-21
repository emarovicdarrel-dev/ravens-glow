import { useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../auth/AuthContext'

const blank = { recipient: '', phone: '', street: '', city: '', state: '' }

export default function Addresses() {
  const { session, loading } = useAuth()
  const [list, setList] = useState([])
  const [form, setForm] = useState(blank)
  const [editing, setEditing] = useState(null) // an address id, 'new', or null
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  async function load() {
    const { data } = await supabase.from('addresses').select('*').order('created_at', { ascending: false })
    setList(data || [])
  }
  useEffect(() => { if (session) load() }, [session?.user?.id])

  if (loading) return <p className="sf-muted">Loading…</p>
  if (!session) return <Navigate to="/account/login" state={{ from: '/account/addresses' }} replace />

  function startEdit(a) {
    setEditing(a ? a.id : 'new')
    setForm(a ? { recipient: a.recipient, phone: a.phone, street: a.street, city: a.city, state: a.state } : blank)
    setError('')
  }

  async function save(e) {
    e.preventDefault()
    setBusy(true); setError('')
    const { error } = editing === 'new'
      ? await supabase.from('addresses').insert({ ...form, customer_id: session.user.id })
      : await supabase.from('addresses').update(form).eq('id', editing)
    if (error) setError(error.message)
    else { setEditing(null); load() }
    setBusy(false)
  }

  async function remove(a) {
    if (!window.confirm('Delete this address?')) return
    setError('')
    const { error } = await supabase.from('addresses').delete().eq('id', a.id)
    if (error) setError(error.code === '23503' ? 'This address is linked to an order, so it cannot be deleted. You can edit it instead.' : error.message)
    else load()
  }

  return (
    <>
      <div className="sf-row">
        <h1 className="sf-h1">Address book</h1>
        {!editing && <button className="sf-btn sf-btn-dark" onClick={() => startEdit(null)}>+ Add</button>}
      </div>
      {error && <div className="sf-error">{error}</div>}

      <p className="sf-muted small">Changes here do not affect orders you have already placed. To change the address on an order, contact us.</p>

      {editing && (
        <form className="sf-box sf-form" onSubmit={save}>
          <input className="sf-input" placeholder="Recipient name" value={form.recipient} onChange={set('recipient')} required />
          <input className="sf-input" placeholder="Phone number" value={form.phone} onChange={set('phone')} required />
          <input className="sf-input" placeholder="Street address" value={form.street} onChange={set('street')} required />
          <div className="sf-two">
            <input className="sf-input" placeholder="City / Town" value={form.city} onChange={set('city')} required />
            <input className="sf-input" placeholder="State" value={form.state} onChange={set('state')} required />
          </div>
          <div className="sf-actions">
            <button className="sf-btn sf-btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save address'}</button>
            <button type="button" className="sf-btn sf-btn-ghost" onClick={() => setEditing(null)}>Cancel</button>
          </div>
        </form>
      )}

      {!editing && list.length === 0 && <p className="sf-muted">You have no saved addresses yet.</p>}
      <div className="sf-lines">
        {list.map((a) => (
          <div className="sf-box" key={a.id}>
            <strong>{a.recipient}</strong>
            <div>{a.street}, {a.city}, {a.state}</div>
            <div className="sf-muted small">{a.phone}</div>
            <div className="sf-line-actions">
              <button className="sf-link-btn" onClick={() => startEdit(a)}>Edit</button>
              <button className="sf-link-btn" onClick={() => remove(a)}>Delete</button>
            </div>
          </div>
        ))}
      </div>
    </>
  )
}
