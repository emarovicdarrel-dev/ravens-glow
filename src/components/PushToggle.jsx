import { useEffect, useState } from 'react'
import { disablePush, enablePush, pushState } from '../lib/push'

const TEXT = {
  web: 'Notifications work in the Raven’s glow app. Install the app to turn them on.',
  unavailable: 'Notifications are not set up in this version of the app yet.',
  blocked: 'Notifications are blocked for this app. Allow them in your phone’s settings, then return here.',
  on: 'Notifications are on for this phone.',
  off: 'Notifications are off for this phone.',
}

export default function PushToggle({ variant = 'store', title = 'Notifications', hint = '' }) {
  const [state, setState] = useState(null)
  const [busy, setBusy] = useState(false)
  useEffect(() => { pushState().then(setState) }, [])

  async function toggle() {
    setBusy(true)
    try { setState(state === 'on' ? await disablePush() : await enablePush()) }
    finally { setBusy(false) }
  }

  const admin = variant === 'admin'
  const canToggle = state === 'on' || state === 'off'
  return (
    <section className={admin ? 'card' : 'sf-box'}>
      <h2 className={admin ? '' : 'sf-h3'}>{title}</h2>
      <p className={admin ? 'muted small' : 'sf-muted small'}>{hint}</p>
      <p className={admin ? 'small' : 'small'}>{state ? TEXT[state] : 'Checking…'}</p>
      {canToggle && (
        <button className={admin ? 'btn btn-primary btn-sm' : 'sf-btn sf-btn-dark'} disabled={busy} onClick={toggle}>
          {busy ? 'Please wait…' : state === 'on' ? 'Turn off notifications' : 'Turn on notifications'}
        </button>
      )}
    </section>
  )
}
