import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { formatNaira, unitPrice } from '../lib/utils'
import { useCart } from './cart'

export default function ProductPage() {
  const { slug } = useParams()
  const navigate = useNavigate()
  const { items, add } = useCart()
  const [p, setP] = useState(null)
  const [loading, setLoading] = useState(true)
  const [img, setImg] = useState(0)
  const [size, setSize] = useState(null)
  const [colour, setColour] = useState(null)
  const [qty, setQty] = useState(1)
  const [note, setNote] = useState('')

  useEffect(() => {
    supabase
      .from('products')
      .select('*, categories(name,size_guide), product_images(*), product_variants(*)')
      .eq('slug', slug).eq('is_active', true).maybeSingle()
      .then(({ data }) => { setP(data); setLoading(false) })
  }, [slug])

  if (loading) return <p className="sf-muted">Loading…</p>
  if (!p) return <p>Product not found. <Link to="/shop">Back to shop</Link></p>

  const images = [...p.product_images].sort((a, b) => a.sort_order - b.sort_order)
  const variants = p.product_variants.filter((v) => v.is_active)
  const sizes = [...new Set(variants.map((v) => v.size).filter(Boolean))]
  const colours = [...new Set(variants.map((v) => v.colour).filter(Boolean))]

  const chosen = variants.find(
    (v) => (sizes.length === 0 || v.size === size) && (colours.length === 0 || v.colour === colour)
  )
  const inCart = items.find((i) => i.variantId === chosen?.id)?.qty || 0
  const left = chosen ? Math.max(0, chosen.stock_qty - inCart) : 0
  const price = chosen ? unitPrice(chosen, p) : Number(p.sale_price ?? p.base_price)

  const sizeOk = (s) => variants.some((v) => v.size === s && (!colour || v.colour === colour) && v.stock_qty > 0)
  const colourOk = (c) => variants.some((v) => v.colour === c && (!size || v.size === size) && v.stock_qty > 0)

  function addToCart(goToCart) {
    setNote('')
    if (sizes.length && !size) return setNote('Please select a size.')
    if (colours.length && !colour) return setNote('Please select a colour.')
    if (!chosen) return setNote('This combination is not available.')
    if (left < 1) return setNote('No more stock available for this option.')
    add(chosen.id, Math.min(qty, left), chosen.stock_qty)
    if (goToCart) navigate('/cart')
    else setNote('Added to cart.')
  }

  return (
    <div className="sf-product">
      <div>
        <div className="sf-gallery">
          {images[img] ? <img src={images[img].url} alt={p.name} /> : <div className="sf-noimg">No image</div>}
        </div>
        {images.length > 1 && (
          <div className="sf-thumbs">
            {images.map((im, i) => (
              <img key={im.id} src={im.url} alt="" className={i === img ? 'active' : ''} onClick={() => setImg(i)} />
            ))}
          </div>
        )}
      </div>

      <div>
        <div className="sf-muted small">{p.categories?.name}</div>
        <h1 className="sf-h1">{p.name}</h1>
        <div className="sf-price">
          <strong>{formatNaira(price)}</strong>
          {p.sale_price != null && !chosen?.price_override && <s className="sf-muted"> {formatNaira(p.base_price)}</s>}
        </div>

        {sizes.length > 0 && (
          <>
            <div className="sf-label">Size</div>
            <div className="sf-opts">
              {sizes.map((s) => (
                <button key={s} type="button" disabled={!sizeOk(s)}
                  className={`sf-opt ${size === s ? 'active' : ''}`} onClick={() => setSize(s)}>{s}</button>
              ))}
            </div>
          </>
        )}
        {colours.length > 0 && (
          <>
            <div className="sf-label">Colour</div>
            <div className="sf-opts">
              {colours.map((c) => (
                <button key={c} type="button" disabled={!colourOk(c)}
                  className={`sf-opt ${colour === c ? 'active' : ''}`} onClick={() => setColour(c)}>{c}</button>
              ))}
            </div>
          </>
        )}

        {chosen && (
          <p className="small sf-muted">
            {chosen.stock_qty === 0 ? 'Sold out' : chosen.stock_qty <= 3 ? `Only ${chosen.stock_qty} left` : 'In stock'}
          </p>
        )}

        <div className="sf-label">Quantity</div>
        <div className="sf-qty">
          <button type="button" onClick={() => setQty((q) => Math.max(1, q - 1))}>−</button>
          <span>{qty}</span>
          <button type="button" onClick={() => setQty((q) => q + 1)}>+</button>
        </div>

        {note && <div className={note === 'Added to cart.' ? 'sf-ok' : 'sf-error'}>{note}</div>}
        <div className="sf-actions">
          <button className="sf-btn sf-btn-primary" onClick={() => addToCart(false)}>Add to cart</button>
          <button className="sf-btn sf-btn-dark" onClick={() => addToCart(true)}>Buy now</button>
        </div>

        {p.description && <p className="sf-desc">{p.description}</p>}
        {p.categories?.size_guide && (
          <details className="sf-details"><summary>Size guide</summary><p>{p.categories.size_guide}</p></details>
        )}
      </div>
    </div>
  )
}
