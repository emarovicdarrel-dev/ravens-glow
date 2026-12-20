import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { getRecent } from './recent'
import ProductCard, { CARD_SELECT } from './ProductCard'

export default function RecentSection({ title = 'Recently viewed', grid = false, exclude = '' }) {
  const [items, setItems] = useState([])

  useEffect(() => {
    const slugs = getRecent().filter((s) => s !== exclude)
    if (slugs.length === 0) { setItems([]); return }
    supabase.from('products').select(CARD_SELECT).in('slug', slugs).eq('is_active', true)
      .then(({ data }) => {
        const bySlug = new Map((data || []).map((p) => [p.slug, p]))
        setItems(slugs.map((s) => bySlug.get(s)).filter(Boolean))
      })
  }, [exclude])

  if (items.length === 0) return null
  return (
    <section className="sf-sec">
      {title && (
        <div className="sf-sec-head"><h2>{title}</h2>{!grid && <Link to="/recent">See all</Link>}</div>
      )}
      <div className={grid ? 'sf-grid' : 'sf-scroll'}>{items.map((p) => <ProductCard key={p.id} p={p} />)}</div>
    </section>
  )
}
