import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { formatNaira, unitPrice } from '../lib/utils'
import { useCart } from './cart'
import ProductCard, { CARD_SELECT } from './ProductCard'
import RecentSection from './RecentSection'
import { Heart } from './wishlist'
import { addRecent } from './recent'
import Reviews from './Reviews'
import Stars from './Stars'

const optionLabel = (v) => [v.size, v.colour].filter(Boolean).join(' · ') || 'Standard'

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
  const [related, setRelated] = useState([])

  useEffect(() => {
    setLoading(true); setSize(null); setColour(null); setQty(1); setNote(''); setImg(0)
    supabase
      .from('products')
      .select('*, categories(name,slug,size_guide), product_images(*), product_variants(*)')
      .eq('slug', slug).eq('is_active', true).maybeSingle()
      .then(({ data }) => { setP(data); setLoading(false) })
  }, [slug])

  useEffect(() => {
    if (!p) return
    supabase.from('products').select(CARD_SELECT).eq('is_active', true)
      .eq('category_id', p.category_id).neq('id', p.id)
      .order('created_at', { ascending: false }).limit(8)
      .then(({ data }) => setRelated(data || []))
  }, [p?.id])

  useEffect(() => { if (p?.slug) addRecent(p.slug) }, [p?.id])

  if (loading) return <p className="sf-muted">Loading…</p>
  if (!p) return <p>Product not found. <Link to="/shop">Back to shop</Link></p>

  const images = [...p.product_images].sort((a, b) => a.sort_order - b.sort_order)
  const variants = p.product_variants.filter((v) => v.is_active)
  const sizes = [...new Set(variants.map((v) => v.size).filter(Boolean))]
  const colours = [...new Set(variants.map((v) => v.colour).filter(Boolean))]
  const soldOutAll = variants.every((v) => v.stock_qty === 0)

  const chosen = variants.find(
    (v) => (sizes.length === 0 || v.size === size) && (colours.length === 0 || v.colour === colour)
  )
  // How many the customer can still add, after what is already in their cart.
  const inCart = items.find((i) => i.variantId === chosen?.id)?.qty || 0
  const stock = chosen?.stock_qty ?? 0
  const left = chosen ? Math.max(0, stock - inCart) : 0
  const q = chosen ? Math.min(Math.max(1, qty), Math.max(1, left)) : 1
  const atMax = !!chosen && left > 0 && q >= left
  const price = chosen ? unitPrice(chosen, p) : Number(p.sale_price ?? p.base_price)

  const sizeOk = (s) => variants.some((v) => v.size === s && (!colour || v.colour === colour) && v.stock_qty > 0)
  const colourOk = (c) => variants.some((v) => v.colour === c && (!size || v.size === size) && v.stock_qty > 0)
  const alternatives = variants.filter((v) => v.stock_qty > 0 && v.id !== chosen?.id).slice(0, 8)

  function chooseSize(s) { setSize(s); setQty(1); setNote('') }
  function chooseColour(c) { setColour(c); setQty(1); setNote('') }
  function pickVariant(v) { setSize(v.size || null); setColour(v.colour || null); setQty(1); setNote('') }

  function addToCart(goToCart) {
    setNote('')
    if (sizes.length && !size) return setNote('Please select a size.')
    if (colours.length && !colour) return setNote('Please select a colour.')
    if (!chosen) return setNote('This combination is not available.')
    if (stock === 0) return setNote('This option is sold out.')
    if (left < 1) {
      if (goToCart) return navigate('/cart')
      return setNote(`You already have all ${stock} available in your cart.`)
    }
    add(chosen.id, q, stock)
    setQty(1)
    if (goToCart) navigate('/cart')
    else setNote('Added to cart.')
  }

  return (
    <>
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
          <div className="sf-titlerow">
            <h1 className="sf-h1">{p.name}</h1>
            <Heart productId={p.id} className="sf-heart sf-heart-lg" />
          </div>
          {p.rating_count > 0 && (
            <button type="button" className="sf-ratingline" onClick={() => document.getElementById('reviews')?.scrollIntoView({ behavior: 'smooth' })}>
              <Stars value={p.rating_avg} /> <span className="sf-muted small">{Number(p.rating_avg).toFixed(1)} ({p.rating_count})</span>
            </button>
          )}
          <div className="sf-price">
            <strong>{formatNaira(price)}</strong>
            {Number(p.base_price) > price && <s className="sf-muted"> {formatNaira(p.base_price)}</s>}
          </div>

          {soldOutAll && (
            <div className="sf-error">This item is sold out at the moment. Have a look at similar items below.</div>
          )}

          {sizes.length > 0 && (
            <>
              <div className="sf-label">Size</div>
              <div className="sf-opts">
                {sizes.map((s) => (
                  <button key={s} type="button" disabled={!sizeOk(s)}
                    className={`sf-opt ${size === s ? 'active' : ''}`} onClick={() => chooseSize(s)}>{s}</button>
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
                    className={`sf-opt ${colour === c ? 'active' : ''}`} onClick={() => chooseColour(c)}>{c}</button>
                ))}
              </div>
            </>
          )}

          {chosen && (
            <p className="small sf-muted">
              {stock === 0
                ? 'Sold out'
                : left === 0
                  ? `All ${stock} available are in your cart`
                  : stock <= 5
                    ? `Only ${left} ${inCart ? 'more ' : ''}left in stock`
                    : 'In stock'}
            </p>
          )}

          <div className="sf-label">Quantity</div>
          <div className="sf-qty">
            <button type="button" disabled={q <= 1} onClick={() => setQty(Math.max(1, q - 1))}>−</button>
            <span>{q}</span>
            <button type="button" disabled={!chosen || q >= left} onClick={() => setQty(q + 1)}>+</button>
          </div>
          {!chosen && !soldOutAll && <p className="sf-muted small sf-hint">Choose your options first.</p>}
          {atMax && <p className="sf-muted small sf-hint">That is the maximum available ({left}).</p>}

          {note && (
            <div className={note === 'Added to cart.' ? 'sf-ok' : 'sf-error'}>
              {note}{note === 'Added to cart.' && <> <Link to="/cart" className="sf-link-btn">View cart</Link></>}
            </div>
          )}

          {chosen && left === 0 && !soldOutAll && (
            <div className="sf-box sf-next">
              <strong>{stock === 0 ? 'This option is sold out.' : `You already have all ${stock} available in your cart.`}</strong>
              <div className="sf-next-actions">
                {inCart > 0 && <Link to="/cart" className="sf-btn sf-btn-dark">View cart</Link>}
                <Link to="/shop" className="sf-btn sf-btn-ghost">Keep shopping</Link>
              </div>
              {alternatives.length > 0 && (
                <>
                  <div className="sf-label">Still available</div>
                  <div className="sf-opts">
                    {alternatives.map((v) => (
                      <button key={v.id} type="button" className="sf-opt" onClick={() => pickVariant(v)}>{optionLabel(v)}</button>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}

          <div className="sf-actions">
            <button className="sf-btn sf-btn-primary" disabled={soldOutAll} onClick={() => addToCart(false)}>Add to cart</button>
            <button className="sf-btn sf-btn-dark" disabled={soldOutAll} onClick={() => addToCart(true)}>Buy now</button>
          </div>

          {p.description && <p className="sf-desc">{p.description}</p>}
          {p.categories?.size_guide && (
            <details className="sf-details"><summary>Size guide</summary><p>{p.categories.size_guide}</p></details>
          )}
        </div>
      </div>

      <Reviews key={p.id} productId={p.id} />

      <RecentSection exclude={p.slug} />

      {related.length > 0 && (
        <section className="sf-sec">
          <div className="sf-sec-head">
            <h2>You may also like</h2>
            {p.categories?.slug && <Link to={`/shop?cat=${p.categories.slug}`}>See all</Link>}
          </div>
          <div className="sf-scroll">{related.map((r) => <ProductCard key={r.id} p={r} />)}</div>
        </section>
      )}
    </>
  )
}
