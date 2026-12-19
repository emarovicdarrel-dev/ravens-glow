import { createContext, useContext, useEffect, useState } from 'react'

const KEY = 'blackraven-cart'
const Ctx = createContext(null)
export const useCart = () => useContext(Ctx)

function read() {
  try { return JSON.parse(localStorage.getItem(KEY)) || [] } catch { return [] }
}

export function CartProvider({ children }) {
  const [items, setItems] = useState(read)

  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(items)) } catch { /* storage unavailable */ }
  }, [items])

  const add = (variantId, qty, max) =>
    setItems((cur) => {
      const ex = cur.find((i) => i.variantId === variantId)
      const q = Math.min((ex?.qty || 0) + qty, max)
      return ex ? cur.map((i) => (i.variantId === variantId ? { ...i, qty: q } : i)) : [...cur, { variantId, qty: q }]
    })
  const setQty = (variantId, qty) =>
    setItems((cur) => cur.map((i) => (i.variantId === variantId ? { ...i, qty } : i)))
  const remove = (variantId) => setItems((cur) => cur.filter((i) => i.variantId !== variantId))
  const clear = () => setItems([])
  const count = items.reduce((n, i) => n + i.qty, 0)

  return <Ctx.Provider value={{ items, add, setQty, remove, clear, count }}>{children}</Ctx.Provider>
}
