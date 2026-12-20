import { Capacitor } from '@capacitor/core'
import { PushNotifications } from '@capacitor/push-notifications'
import { supabase } from './supabase'

// Notifications only exist in the Android app, and only when the app was built with Firebase settings.
export const isNative = Capacitor.isNativePlatform()
export const pushReady = isNative && import.meta.env.VITE_PUSH_ENABLED === 'true'

const TOKEN_KEY = 'rg-push-token'
const OFF_KEY = 'rg-push-off'
const ls = {
  get: (k) => { try { return localStorage.getItem(k) } catch { return null } },
  set: (k, v) => { try { localStorage.setItem(k, v) } catch { /* ignore */ } },
  del: (k) => { try { localStorage.removeItem(k) } catch { /* ignore */ } },
}

let listening = false
let onForeground = null
export const setForegroundHandler = (fn) => { onForeground = fn }

async function saveToken(token) {
  ls.set(TOKEN_KEY, token)
  const { data } = await supabase.auth.getSession()
  if (!data.session) return
  const { error } = await supabase.rpc('register_device_token', { p_token: token, p_platform: 'android' })
  if (error) console.error('Could not save the device token:', error.message)
}

export async function setupPush() {
  if (!pushReady || listening) return
  listening = true
  try {
    await PushNotifications.createChannel({ id: 'default', name: 'Raven’s glow', description: 'Orders and updates', importance: 4, visibility: 1 })
  } catch { /* channels only exist on Android 8+ */ }
  PushNotifications.addListener('registration', (t) => { saveToken(t.value) })
  PushNotifications.addListener('registrationError', (e) => console.error('Push registration error', e))
  PushNotifications.addListener('pushNotificationReceived', (n) => { onForeground && onForeground(n) })
  PushNotifications.addListener('pushNotificationActionPerformed', (a) => {
    const url = a.notification?.data?.url
    if (url) window.location.hash = '#' + url
  })
}

export async function pushState() {
  if (!isNative) return 'web'
  if (!pushReady) return 'unavailable'
  const p = await PushNotifications.checkPermissions()
  if (p.receive === 'denied') return 'blocked'
  return p.receive === 'granted' && ls.get(OFF_KEY) !== '1' ? 'on' : 'off'
}

export async function enablePush() {
  if (!pushReady) return 'unavailable'
  await setupPush()
  let p = await PushNotifications.checkPermissions()
  if (p.receive !== 'granted') p = await PushNotifications.requestPermissions()
  if (p.receive !== 'granted') return 'blocked'
  ls.del(OFF_KEY)
  await PushNotifications.register()
  return 'on'
}

// Refreshes the device token quietly at app start and after sign-in.
export async function refreshPush() {
  if (!pushReady) return
  await setupPush()
  if (ls.get(OFF_KEY) === '1') return
  const p = await PushNotifications.checkPermissions()
  if (p.receive === 'granted') await PushNotifications.register()
}

export async function forgetToken() {
  const token = ls.get(TOKEN_KEY)
  if (token) await supabase.from('device_tokens').delete().eq('token', token)
}

export async function disablePush() {
  ls.set(OFF_KEY, '1')
  await forgetToken()
  try { await PushNotifications.unregister() } catch { /* ignore */ }
  return 'off'
}
