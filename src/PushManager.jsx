import { useEffect, useRef, useState } from 'react'
import { useAuth } from './auth/AuthContext'
import { useInbox } from './store/inbox'
import { pushReady, refreshPush, setForegroundHandler, setupPush } from './lib/push'

// Keeps this phone registered for notifications and shows alerts while the app is open.
export default function PushManager() {
  const { session } = useAuth()
  const { refresh } = useInbox()
  const userId = session?.user?.id
  const [toast, setToast] = useState(null)
  const refreshRef = useRef(refresh)
  refreshRef.current = refresh

  useEffect(() => {
    if (!pushReady) return
    setupPush()
    setForegroundHandler((n) => {
      setToast({ title: n.title, body: n.body, url: n.data?.url })
      refreshRef.current()
      setTimeout(() => setToast(null), 6000)
    })
  }, [])

  useEffect(() => { if (userId) refreshPush() }, [userId])

  if (!toast) return null
  return (
    <div role="alert"
      onClick={() => { if (toast.url) window.location.hash = '#' + toast.url; setToast(null) }}
      style={{ position: 'fixed', top: 10, left: 10, right: 10, zIndex: 100, background: '#0B0B10', color: '#fff',
        border: '1px solid #C8A24A', borderRadius: 12, padding: '12px 14px', boxShadow: '0 6px 24px rgba(0,0,0,.4)', cursor: 'pointer' }}>
      <strong>{toast.title}</strong>
      <div style={{ fontSize: '.9rem', color: '#E3C374' }}>{toast.body}</div>
    </div>
  )
}
