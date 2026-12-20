import { useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../auth/AuthContext'

export default function Profile() {
  const { session, profile, loading, refreshProfile } = useAuth()
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [pw, setPw] = useState('')
  const [pw2, setPw2] = useState('')
  const [info, setInfo] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    setName(profile?.full_name || '')
    setPhone(profile?.phone || '')
  }, [profile?.id])

  if (loading) return <p className="sf-muted">Loading…</p>
  if (!session) return <Navigate to="/account/login" state={{ from: '/account/profile' }} replace />

  async function saveDetails(e) {
    e.preventDefault()
    setBusy(true); setError(''); setInfo('')
    const { error } = await supabase.from('profiles').update({ full_name: name.trim(), phone: phone.trim() }).eq('id', session.user.id)
    if (error) setError(error.message)
    else { await refreshProfile(); setInfo('Your details have been saved.') }
    setBusy(false)
  }

  async function changePassword(e) {
    e.preventDefault()
    setError(''); setInfo('')
    if (pw.length < 6) return setError('The new password must be at least 6 characters.')
    if (pw !== pw2) return setError('The two passwords do not match.')
    setBusy(true)
    const { error } = await supabase.auth.updateUser({ password: pw })
    if (error) setError(error.message)
    else { setPw(''); setPw2(''); setInfo('Your password has been changed.') }
    setBusy(false)
  }

  return (
    <>
      <h1 className="sf-h1">Account management</h1>
      {error && <div className="sf-error">{error}</div>}
      {info && <div className="sf-ok">{info}</div>}

      <form className="sf-box sf-form" onSubmit={saveDetails}>
        <h2 className="sf-h3">Your details</h2>
        <input className="sf-input" value={session.user.email} disabled aria-label="Email" />
        <input className="sf-input" placeholder="Full name" value={name} onChange={(e) => setName(e.target.value)} required />
        <input className="sf-input" placeholder="Phone number" value={phone} onChange={(e) => setPhone(e.target.value)} required />
        <button className="sf-btn sf-btn-primary" disabled={busy}>Save details</button>
      </form>

      <form className="sf-box sf-form" onSubmit={changePassword}>
        <h2 className="sf-h3">Change password</h2>
        <input className="sf-input" type="password" placeholder="New password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" required />
        <input className="sf-input" type="password" placeholder="Confirm new password" value={pw2} onChange={(e) => setPw2(e.target.value)} autoComplete="new-password" required />
        <button className="sf-btn sf-btn-dark" disabled={busy}>Change password</button>
      </form>
    </>
  )
}
