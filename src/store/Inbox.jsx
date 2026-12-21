import { useEffect, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../auth/AuthContext'
import { useInbox } from './inbox'

export default function Inbox() {
  const { session, loading } = useAuth()
  const { unread, refresh } = useInbox()
  const navigate = useNavigate()
  const [items, setItems] = useState([])
  const [busy, setBusy] = useState(true)
  const [error, setError] = useState('')

  async function load() {
    const { data, error } = await supabase.from('inbox_messages').select('*')
      .order('created_at', { ascending: false }).limit(50)
    if (error) setError(error.message)
    else setItems(data)
    setBusy(false)
  }
  useEffect(() => { if (session) { load(); refresh() } }, [session?.user?.id])

  if (loading) return <p className="sf-muted">Loading…</p>
  if (!session) return <Navigate to="/account/login" state={{ from: '/inbox' }} replace />

  async function open(m) {
    if (!m.is_read) {
      await supabase.rpc('mark_inbox_read', { p_id: m.id })
      setItems((cur) => cur.map((x) => (x.id === m.id ? { ...x, is_read: true } : x)))
      refresh()
    }
    if (m.url) navigate(m.url)
  }
  async function markAll() {
    await supabase.rpc('mark_all_inbox_read')
    setItems((cur) => cur.map((x) => ({ ...x, is_read: true })))
    refresh()
  }
  async function remove(m, e) {
    e.stopPropagation()
    const { error } = await supabase.from('inbox_messages').delete().eq('id', m.id)
    if (error) return setError(error.message)
    setItems((cur) => cur.filter((x) => x.id !== m.id))
    refresh()
  }

  return (
    <>
      <div className="sf-row">
        <h1 className="sf-h1">Inbox</h1>
        {unread > 0 && <button className="sf-link-btn" onClick={markAll}>Mark all as read</button>}
      </div>
      {error && <div className="sf-error">{error}</div>}
      {busy && <p className="sf-muted">Loading…</p>}
      {!busy && items.length === 0 && (
        <p className="sf-muted">No messages yet. Updates about your orders and news from the store will appear here.</p>
      )}
      <div className="sf-lines">
        {items.map((m) => (
          <div key={m.id} className={`sf-msg ${m.is_read ? '' : 'unread'}`} onClick={() => open(m)} role="button" tabIndex={0}
            onKeyDown={(e) => { if (e.key === 'Enter') open(m) }}>
            <span className={`dot ${m.is_read ? 'read' : ''}`} />
            <div className="sf-msg-main">
              <div className="sf-msg-title">{m.title}</div>
              <div>{m.body}</div>
              <div className="sf-muted small">{new Date(m.created_at).toLocaleString()}</div>
            </div>
            <button className="sf-msg-x" onClick={(e) => remove(m, e)} aria-label="Delete message">×</button>
          </div>
        ))}
      </div>
    </>
  )
}
