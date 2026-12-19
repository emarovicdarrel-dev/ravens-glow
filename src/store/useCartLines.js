import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import { unitPrice } from '../lib/utils'
import { useCart } from './cart'

// Joins the local cart with live product data so prices and stock are always current.
export default function useCartLines() {
  const { items, remove } = useCart()
  const [map, setMap] = useState({})
  const [loading, setLoading] = useState(true)
  const key = items.map((i) => i.variantId).sort().join(',')

  useEffect(() => {
    if (!key) { setMap({}); setLoading(false); return }
    setLoading(true)
    supabase
      .from('product_variants')
      .select('id,size,colour,stock_qty,price_override,is_active,products(name,slug,base_price,sale_price,is_active,product_images(url,sort_order))')
      .in('id', key.split(','))
      .then(({ data }) => {
        setMap(Object.fromEntries((data || []).map((v) => [v.id, v])))
        setLoading(false)
      })
  }, [key])

  // Drop items that no longer exist or have been hidden by the store.
  useEffect(() => {
    if (loading) return
    items.forEach((i) => {
      const v = map[i.variantId]
      if (!v || !v.is_active || !v.products?.is_active) remove(i.variantId)
    })
  }, [loading, map])

  const lines = useMemo(
    () =>
      items
        .map((i) => ({ ...i, v: map[i.variantId] }))
        .filter((l) => l.v && l.v.is_active && l.v.products?.is_active)
        .map((l) => ({ ...l, price: unitPrice(l.v, l.v.products) })),
    [items, map]
  )
  const subtotal = lines.reduce((n, l) => n + l.price * l.qty, 0)
  const problem = lines.some((l) => l.v.stock_qty === 0 || l.qty > l.v.stock_qty)
  return { lines, subtotal, loading, problem }
}
