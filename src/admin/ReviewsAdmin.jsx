import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

export default function ReviewsAdmin() {
  const [list, setList] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  async function load() {
    const { data, error } = await supabase.from('reviews').select('*, products(name)')
      .order('created_at', { ascending: false }).limit(100)
    if (error) setError(error.message)
    else setList(data)
    setLoading(false)
  }
  useEffect(() => { load() }, [])

  async function toggle(r) {
    setError('')
    const { error } = await supabase.from('reviews').update({ is_hidden: !r.is_hidden }).eq('id', r.id)
    if (error) setError(error.message); else load()
  }
  async function remove(r) {
    if (!window.confirm('Delete this review permanently?')) return
    setError('')
    const { error } = await supabase.from('reviews').delete().eq('id', r.id)
    if (error) setError(error.message); else load()
  }

  return (
    <>
      <div className="page-head"><h1>Reviews</h1></div>
      <p className="muted small">Reviews appear on the store straight away. Hide one to remove it from the store and from the product's rating without deleting it.</p>
      {error && <div className="error">{error}</div>}
      {loading && <p className="muted">Loading…</p>}
      {!loading && list.length === 0 && <p className="muted">No reviews yet.</p>}
      <div className="list">
        {list.map((r) => (
          <div className="card" key={r.id}>
            <div className="item">
              <div className="item-main">
                <strong>{r.products?.name || 'Product'}</strong>
                <div className="small">{'★'.repeat(r.rating)}{'☆'.repeat(5 - r.rating)} · {r.reviewer_name}</div>
              </div>
              <button className={`badge ${r.is_hidden ? 'off' : 'ok'}`} onClick={() => toggle(r)}>{r.is_hidden ? 'Hidden' : 'Shown'}</button>
              <button className="btn btn-danger btn-sm" onClick={() => remove(r)}>Delete</button>
            </div>
            {r.comment && <p className="small">{r.comment}</p>}
            <div className="muted small">{new Date(r.created_at).toLocaleString()}</div>
          </div>
        ))}
      </div>
    </>
  )
}
