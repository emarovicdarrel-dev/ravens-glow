import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import PushToggle from '../components/PushToggle'

export default function Notify() {
  const [form, setForm] = useState({ title: '', body: '', url: '/shop' })
  const [history, setHistory] = useState([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')

  async function load() {
    const { data } = await supabase.from('broadcasts').select('*').order('created_at', { ascending: false }).limit(10)
    setHistory(data || [])
  }
  useEffect(() => { load() }, [])

  async function send(e) {
    e.preventDefault()
    if (!window.confirm('Send this to every customer who has turned notifications on?')) return
    setBusy(true); setError(''); setInfo('Sending…')
    const { error } = await supabase.from('broadcasts').insert({
      title: form.title.trim(), body: form.body.trim(), url: form.url,
    })
    if (error) { setError(error.message); setInfo(''); setBusy(false); return }
    setForm({ ...form, title: '', body: '' })
    for (let i = 0; i < 4; i++) { await new Promise((r) => setTimeout(r, 2500)); await load() }
    setInfo(''); setBusy(false)
  }

  return (
    <>
      <div className="page-head"><h1>Notifications</h1></div>

      <PushToggle variant="admin" title="Order alerts on this phone"
        hint="Turn this on in the app to get an alert whenever an order arrives or an online payment is received." />

      <form className="card" onSubmit={send}>
        <h2>Send an update to customers</h2>
        <p className="muted small">Every customer will see it in their Inbox, and customers who turned on notifications in the app also get an alert. Keep it short and useful, such as new arrivals or a sale.</p>
        <label className="field"><span>Title</span>
          <input maxLength={60} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required /></label>
        <label className="field"><span>Message</span>
          <textarea rows="3" maxLength={200} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} required /></label>
        <label className="field"><span>When tapped, open</span>
          <select value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })}>
            <option value="/shop">The shop</option>
            <option value="/">The home page</option>
          </select></label>
        {error && <div className="error">{error}</div>}
        {info && <p className="muted small">{info}</p>}
        <button className="btn btn-primary" disabled={busy}>{busy ? 'Sending…' : 'Send to customers'}</button>
      </form>

      <h2>Recent updates</h2>
      {history.length === 0 && <p className="muted small">Nothing sent yet.</p>}
      <div className="list">
        {history.map((h) => (
          <div className="card" key={h.id}>
            <strong>{h.title}</strong>
            <div className="small">{h.body}</div>
            <div className="muted small">
              {new Date(h.created_at).toLocaleString()} · {h.status === 'sent' ? `sent to ${h.sent_count} device${h.sent_count === 1 ? '' : 's'}` : h.status === 'failed' ? `failed${h.error ? `: ${h.error}` : ''}` : 'sending…'}
            </div>
          </div>
        ))}
      </div>
    </>
  )
}
