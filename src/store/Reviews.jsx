import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../auth/AuthContext'
import Stars, { StarInput } from './Stars'

export default function Reviews({ productId }) {
  const { session } = useAuth()
  const uid = session?.user?.id
  const [summary, setSummary] = useState({ rating_avg: 0, rating_count: 0 })
  const [list, setList] = useState([])
  const [canReview, setCanReview] = useState(false)
  const [rating, setRating] = useState(0)
  const [comment, setComment] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')

  const load = useCallback(async () => {
    const [s, r] = await Promise.all([
      supabase.from('products').select('rating_avg,rating_count').eq('id', productId).maybeSingle(),
      supabase.from('reviews')
        .select('id,customer_id,rating,comment,reviewer_name,created_at,is_hidden')
        .eq('product_id', productId).order('created_at', { ascending: false }).limit(30),
    ])
    if (s.data) setSummary(s.data)
    setList(r.data || [])
  }, [productId])

  useEffect(() => { load() }, [load])
  useEffect(() => {
    if (!uid) { setCanReview(false); return }
    supabase.rpc('can_review', { p_product_id: productId }).then(({ data }) => setCanReview(!!data))
  }, [uid, productId])

  const mine = list.find((r) => r.customer_id === uid)
  useEffect(() => {
    setRating(mine ? mine.rating : 0)
    setComment(mine?.comment || '')
  }, [mine?.id])

  const shown = list.filter((r) => !r.is_hidden)

  async function submit(e) {
    e.preventDefault()
    setBusy(true); setError(''); setInfo('')
    const { error } = await supabase.rpc('submit_review', {
      p_product_id: productId, p_rating: rating, p_comment: comment.trim() || null,
    })
    if (error) setError(error.message)
    else { setInfo('Thank you! Your review has been saved.'); await load() }
    setBusy(false)
  }

  async function remove() {
    if (!window.confirm('Delete your review?')) return
    setBusy(true); setError(''); setInfo('')
    const { error } = await supabase.from('reviews').delete().eq('id', mine.id)
    if (error) setError(error.message)
    else { setRating(0); setComment(''); await load() }
    setBusy(false)
  }

  return (
    <section className="sf-sec" id="reviews">
      <div className="sf-sec-head"><h2>Ratings &amp; reviews</h2></div>

      {summary.rating_count > 0 ? (
        <div className="sf-rsum">
          <div className="sf-rbig">{Number(summary.rating_avg).toFixed(1)}</div>
          <div>
            <Stars value={summary.rating_avg} size="1.3rem" />
            <div className="sf-muted small">{summary.rating_count} review{summary.rating_count === 1 ? '' : 's'}</div>
          </div>
        </div>
      ) : (
        <p className="sf-muted">No reviews yet.</p>
      )}

      {shown.map((r) => (
        <div className="sf-box sf-review" key={r.id}>
          <div className="sf-row">
            <Stars value={r.rating} />
            <span className="sf-muted small">{new Date(r.created_at).toLocaleDateString()}</span>
          </div>
          {r.comment && <p>{r.comment}</p>}
          <div className="sf-muted small">{r.reviewer_name} · <span className="sf-verified">Verified purchase</span></div>
        </div>
      ))}

      {!uid && (
        <p className="sf-muted small">
          <Link to="/account/login" state={{ from: '/orders' }} className="sf-link-btn">Sign in</Link> to review a product you have received.
        </p>
      )}
      {uid && !canReview && (
        <p className="sf-muted small">Only customers who have received this product can review it.</p>
      )}
      {uid && canReview && (
        <form className="sf-box sf-form" onSubmit={submit}>
          <h3 className="sf-h3">{mine ? 'Edit your review' : 'Write a review'}</h3>
          <StarInput value={rating} onChange={setRating} />
          <textarea className="sf-input" rows="3" maxLength={1000} placeholder="Tell others what you think (optional)"
            value={comment} onChange={(e) => setComment(e.target.value)} />
          {error && <div className="sf-error">{error}</div>}
          {info && <div className="sf-ok">{info}</div>}
          <div className="sf-actions">
            <button className="sf-btn sf-btn-primary" disabled={busy || rating < 1}>{busy ? 'Saving…' : mine ? 'Update review' : 'Submit review'}</button>
            {mine && <button type="button" className="sf-link-btn" onClick={remove}>Delete my review</button>}
          </div>
        </form>
      )}
    </section>
  )
}
