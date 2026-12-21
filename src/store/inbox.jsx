import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../auth/AuthContext'

const Ctx = createContext({ unread: 0, refresh: () => {} })
export const useInbox = () => useContext(Ctx)

export function InboxProvider({ children }) {
  const { session } = useAuth()
  const uid = session?.user?.id
  const [unread, setUnread] = useState(0)

  const refresh = useCallback(async () => {
    if (!uid) { setUnread(0); return }
    const { count } = await supabase.from('inbox_messages').select('id', { count: 'exact', head: true }).eq('is_read', false)
    setUnread(count || 0)
  }, [uid])

  useEffect(() => {
    refresh()
    if (!uid) return
    const timer = setInterval(refresh, 60000)
    const onFocus = () => { if (document.visibilityState !== 'hidden') refresh() }
    window.addEventListener('focus', onFocus)
    document.addEventListener('visibilitychange', onFocus)
    return () => {
      clearInterval(timer)
      window.removeEventListener('focus', onFocus)
      document.removeEventListener('visibilitychange', onFocus)
    }
  }, [refresh, uid])

  return <Ctx.Provider value={{ unread, refresh }}>{children}</Ctx.Provider>
}
