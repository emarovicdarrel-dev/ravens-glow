import { Navigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import PushToggle from '../components/PushToggle'

export default function NotificationSettings() {
  const { session, loading } = useAuth()
  if (loading) return <p className="sf-muted">Loading…</p>
  if (!session) return <Navigate to="/account/login" state={{ from: '/account/notifications' }} replace />
  return (
    <>
      <h1 className="sf-h1">Notification preferences</h1>
      <PushToggle title="Order and offer alerts"
        hint="Get an alert when your order status changes, and hear about new arrivals and offers. These alerts work in the Android app." />
      <p className="sf-muted small">Notifications on iPhone are not available yet. You can always follow your order under My account, then Orders.</p>
    </>
  )
}
