import { createContext, useContext, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../auth/AuthContext'

const Ctx = createContext({ ids: new Set(), ready: false, has: () => false, toggle: async () => {}, count: 0 })
export const useWishlist = () => useContext(Ctx)

export function WishlistProvider({ children }) {
  const { session } = useAuth()
  const userId = session?.user?.id
  const [ids, setIds] = useState(() => new Set())
  const [ready, setReady] = useState(false)

  useEffect(() => {
    setReady(false)
    if (!userId) { setIds(new Set()); return }
    supabase.from('wishlist_items').select('product_id').then(({ data }) => {
      setIds(new Set((data || []).map((r) => r.product_id)))
      setReady(true)
    })
  }, [userId])

  async function toggle(productId) {
    if (!userId) return
    const on = ids.has(productId)
    const flip = (add) => setIds((prev) => { const n = new Set(prev); add ? n.add(productId) : n.delete(productId); return n })
    flip(!on) // update the screen straight away
    const { error } = on
      ? await supabase.from('wishlist_items').delete().eq('customer_id', userId).eq('product_id', productId)
      : await supabase.from('wishlist_items').insert({ customer_id: userId, product_id: productId })
    if (error) flip(on) // put it back if saving failed
  }

  return <Ctx.Provider value={{ ids, ready, has: (id) => ids.has(id), toggle, count: ids.size }}>{children}</Ctx.Provider>
}

export function Heart({ productId, className = 'sf-heart' }) {
  const { session } = useAuth()
  const { has, toggle } = useWishlist()
  const navigate = useNavigate()
  const on = has(productId)
  return (
    <button type="button" className={`${className} ${on ? 'on' : ''}`} aria-pressed={on}
      aria-label={on ? 'Remove from wishlist' : 'Add to wishlist'}
      onClick={(e) => {
        e.preventDefault(); e.stopPropagation()
        if (!session) { navigate('/account/login', { state: { from: '/wishlist' } }); return }
        toggle(productId)
      }}>
      {on ? '♥' : '♡'}
    </button>
  )
}
