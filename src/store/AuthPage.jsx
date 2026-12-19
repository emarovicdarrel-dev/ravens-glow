import { useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../auth/AuthContext'

export default function AuthPage() {
  const { session } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const redirectTo = location.state?.from || '/account'
  const [mode, setMode] = useState('signin')
  const [f, setF] = useState({ full_name: '', phone: '', email: '', password: '' })
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }))

  if (session) return <Navigate to={redirectTo} replace />

  async function submit(e) {
    e.preventDefault()
    setBusy(true); setError(''); setInfo('')
    if (mode === 'signin') {
      const { error } = await supabase.auth.signInWithPassword({ email: f.email, password: f.password })
      if (error) setError(error.message)
      else navigate(redirectTo, { replace: true })
    } else {
      const { data, error } = await supabase.auth.signUp({
        email: f.email, password: f.password,
        options: { data: { full_name: f.full_name.trim(), phone: f.phone.trim() } },
      })
      if (error) setError(error.message)
      else if (!data.session) setInfo('Account created. Please check your email to confirm your address, then sign in.')
    }
    setBusy(false)
  }

  return (
    <form className="sf-box sf-auth" onSubmit={submit}>
      <h1 className="sf-h1">{mode === 'signin' ? 'Sign in' : 'Create account'}</h1>
      {mode === 'signup' && (
        <>
          <input className="sf-input" placeholder="Full name" value={f.full_name} onChange={set('full_name')} required />
          <input className="sf-input" placeholder="Phone number" value={f.phone} onChange={set('phone')} required />
        </>
      )}
      <input className="sf-input" type="email" placeholder="Email" value={f.email} onChange={set('email')} required autoComplete="email" />
      <input className="sf-input" type="password" placeholder="Password (min. 6 characters)" minLength={6}
        value={f.password} onChange={set('password')} required autoComplete={mode === 'signin' ? 'current-password' : 'new-password'} />
      {error && <div className="sf-error">{error}</div>}
      {info && <div className="sf-ok">{info}</div>}
      <button className="sf-btn sf-btn-primary sf-block" disabled={busy}>{busy ? 'Please wait…' : mode === 'signin' ? 'Sign in' : 'Create account'}</button>
      <button type="button" className="sf-link-btn" onClick={() => { setMode(mode === 'signin' ? 'signup' : 'signin'); setError(''); setInfo('') }}>
        {mode === 'signin' ? 'New here? Create an account' : 'Already have an account? Sign in'}
      </button>
    </form>
  )
}
