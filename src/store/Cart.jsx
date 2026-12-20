import { Link, useNavigate } from 'react-router-dom'
import { formatNaira } from '../lib/utils'
import { useCart } from './cart'
import useCartLines from './useCartLines'

export default function Cart() {
  const { setQty, remove } = useCart()
  const { lines, subtotal, loading, problem } = useCartLines()
  const navigate = useNavigate()

  if (loading) return <p className="sf-muted">Loading…</p>
  if (lines.length === 0)
    return (
      <div className="sf-empty">
        <h1 className="sf-h1">Your cart is empty</h1>
        <Link to="/shop" className="sf-btn sf-btn-dark">Continue shopping</Link>
      </div>
    )

  return (
    <>
      <h1 className="sf-h1">Cart</h1>
      <div className="sf-lines">
        {lines.map((l) => {
          const cover = [...(l.v.products.product_images || [])].sort((a, b) => a.sort_order - b.sort_order)[0]
          return (
            <div className="sf-line" key={l.variantId}>
              {cover ? <img src={cover.url} alt="" /> : <div className="sf-noimg sf-line-img" />}
              <div className="sf-line-main">
                <Link to={`/product/${l.v.products.slug}`} className="sf-pname">{l.v.products.name}</Link>
                <div className="sf-muted small">{[l.v.size, l.v.colour].filter(Boolean).join(' · ')}</div>
                <div>{formatNaira(l.price)}</div>
                {l.v.stock_qty === 0 && <div className="sf-error">Sold out. Please remove this item.</div>}
                {l.v.stock_qty > 0 && l.qty > l.v.stock_qty && (
                  <div className="sf-error">Only {l.v.stock_qty} left. <button className="sf-link-btn" onClick={() => setQty(l.variantId, l.v.stock_qty)}>Change to {l.v.stock_qty}</button></div>
                )}
                {l.v.stock_qty > 0 && l.qty === l.v.stock_qty && <div className="sf-muted small">That is all we have in stock.</div>}
                <div className="sf-line-actions">
                  <div className="sf-qty">
                    <button onClick={() => setQty(l.variantId, Math.max(1, l.qty - 1))}>−</button>
                    <span>{l.qty}</span>
                    <button disabled={l.qty >= l.v.stock_qty} onClick={() => setQty(l.variantId, l.qty + 1)}>+</button>
                  </div>
                  <button className="sf-link-btn" onClick={() => remove(l.variantId)}>Remove</button>
                </div>
              </div>
              <strong>{formatNaira(l.price * l.qty)}</strong>
            </div>
          )
        })}
      </div>
      <div className="sf-summary">
        <div className="sf-row"><span>Subtotal</span><strong>{formatNaira(subtotal)}</strong></div>
        <p className="sf-muted small">Delivery fee is added at checkout.</p>
        <button className="sf-btn sf-btn-primary sf-block" disabled={problem} onClick={() => navigate('/checkout')}>
          Proceed to checkout
        </button>
      </div>
    </>
  )
}
