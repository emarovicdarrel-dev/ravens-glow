import { useEffect, useRef, useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { STORE } from '../config'
import ProductCard, { CARD_SELECT } from './ProductCard'
import RecentSection from './RecentSection'

const SLIDES = [
  { cls: 's1', kicker: 'Welcome', title: 'Wears with presence.', text: STORE.intro, cta: 'Shop now' },
  { cls: 's2', kicker: 'Just in', title: 'New arrivals', text: 'See the latest additions to the store.', cta: 'See what is new' },
  { cls: 's3', kicker: 'Easy ordering', title: 'Pay your way', text: 'Pay online by card or transfer, or pay when your order arrives.', cta: 'Start shopping' },
]

function Carousel() {
  const [i, setI] = useState(0)
  const touch = useRef(null)
  const go = (n) => setI((n + SLIDES.length) % SLIDES.length)

  useEffect(() => {
    const t = setInterval(() => setI((x) => (x + 1) % SLIDES.length), 5500)
    return () => clearInterval(t)
  }, [i])

  return (
    <div className="sf-car"
      onTouchStart={(e) => { touch.current = e.touches[0].clientX }}
      onTouchEnd={(e) => {
        if (touch.current == null) return
        const dx = e.changedTouches[0].clientX - touch.current
        if (Math.abs(dx) > 40) go(i + (dx < 0 ? 1 : -1))
        touch.current = null
      }}>
      {SLIDES.map((s, n) => (
        <div key={s.cls} className={`sf-slide ${s.cls} ${n === i ? 'on' : ''}`} aria-hidden={n !== i}>
          <div className="sf-kicker">{s.kicker}</div>
          <h2>{s.title}</h2>
          <p>{s.text}</p>
          <div><Link to="/shop" className="sf-btn sf-btn-gold" tabIndex={n === i ? 0 : -1}>{s.cta}</Link></div>
        </div>
      ))}
      <div className="sf-dots">
        {SLIDES.map((s, n) => (
          <button key={s.cls} className={`sf-dot ${n === i ? 'on' : ''}`} onClick={() => go(n)} aria-label={`Slide ${n + 1}`} />
        ))}
      </div>
    </div>
  )
}

function Section({ title, to, children }) {
  return (
    <section className="sf-sec">
      <div className="sf-sec-head"><h2>{title}</h2>{to && <Link to={to}>See all</Link>}</div>
      {children}
    </section>
  )
}

export default function Home() {
  const { cats } = useOutletContext()
  const [deals, setDeals] = useState([])
  const [featured, setFeatured] = useState([])
  const [latest, setLatest] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const base = () => supabase.from('products').select(CARD_SELECT).eq('is_active', true).order('created_at', { ascending: false })
    Promise.all([
      base().not('sale_price', 'is', null).limit(12),
      base().eq('is_featured', true).limit(10),
      base().limit(10),
    ]).then(([d, f, l]) => {
      setDeals((d.data || []).filter((p) => Number(p.base_price) > Number(p.sale_price)))
      setFeatured(f.data || [])
      setLatest(l.data || [])
      setLoading(false)
    })
  }, [])

  return (
    <>
      <div className="sf-cats">
        {cats.map((c) => (
          <Link key={c.slug} to={`/shop?cat=${c.slug}`} className="sf-cat">
            <div className="sf-cat-c"><span>{c.name.charAt(0).toUpperCase()}</span></div>
            {c.name}
          </Link>
        ))}
      </div>

      <div className="sf-top">
        <aside className="sf-side">
          <div className="sf-side-title">Categories</div>
          {cats.map((c) => <Link key={c.slug} to={`/shop?cat=${c.slug}`}>{c.name}<span>›</span></Link>)}
          <Link to="/shop">All products<span>›</span></Link>
        </aside>
        <Carousel />
      </div>

      <div className="sf-trust">
        <div><b>Pay on delivery</b><span>or pay online</span></div>
        <div><b>Secure payment</b><span>by Paystack</span></div>
        <div><b>Track orders</b><span>from your account</span></div>
      </div>

      {loading && <p className="sf-muted">Loading…</p>}

      {deals.length > 0 && (
        <section className="sf-deals">
          <div className="sf-sec-head"><h2>✦ Deals</h2><Link to="/shop">See all</Link></div>
          <div className="sf-scroll">{deals.map((p) => <ProductCard key={p.id} p={p} />)}</div>
        </section>
      )}

      {featured.length > 0 && (
        <Section title="Featured" to="/shop">
          <div className="sf-scroll">{featured.map((p) => <ProductCard key={p.id} p={p} />)}</div>
        </Section>
      )}

      <RecentSection />

      {latest.length > 0 && (
        <Section title="New arrivals" to="/shop">
          <div className="sf-grid">{latest.map((p) => <ProductCard key={p.id} p={p} />)}</div>
        </Section>
      )}

      {!loading && latest.length === 0 && <p className="sf-muted">Products are coming soon.</p>}
    </>
  )
}
