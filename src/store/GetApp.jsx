import { Link } from 'react-router-dom'
import { Capacitor } from '@capacitor/core'
import { STORE } from '../config'

export default function GetApp() {
  const native = Capacitor.isNativePlatform()
  const ua = navigator.userAgent
  const android = /Android/i.test(ua)
  const ios = /iPhone|iPad|iPod/i.test(ua)
  const standalone = window.navigator.standalone === true || window.matchMedia?.('(display-mode: standalone)').matches

  if (native || standalone) {
    return (
      <div className="sf-box">
        <h1 className="sf-h1">You already have the app</h1>
        <p>Thank you for using {STORE.name}. <Link to="/shop" className="sf-link-btn">Continue shopping</Link></p>
      </div>
    )
  }

  const iphone = (
    <div className="sf-box" key="ios">
      <h2 className="sf-h3">iPhone and iPad</h2>
      <p>Add {STORE.name} to your Home Screen. It opens full screen, just like an app.</p>
      <ol className="sf-ol">
        <li>Open this page in <strong>Safari</strong>.</li>
        <li>Tap the <strong>Share</strong> button (the square with an arrow pointing up).</li>
        <li>Scroll down and tap <strong>Add to Home Screen</strong>, then tap <strong>Add</strong>.</li>
        <li>Open {STORE.name} from your Home Screen.</li>
      </ol>
    </div>
  )

  const droid = (
    <div className="sf-box" key="android">
      <h2 className="sf-h3">Android</h2>
      <a className="sf-btn sf-btn-primary sf-block" href={STORE.apkUrl}>Download for Android</a>
      <ol className="sf-ol">
        <li>Tap <strong>Download for Android</strong> and wait for the file to finish.</li>
        <li>Open the downloaded file (tap the notification, or find it in Files, then Downloads).</li>
        <li>If Android asks, allow installs from this source (your browser or Files app), go back, and tap <strong>Install</strong>.</li>
        <li>Open {STORE.name}, sign in, and turn on notifications from the Account page.</li>
      </ol>
      <p className="sf-muted small">
        Android may show a one-time warning because the app is not from the Play Store. Only install it from this official page.
      </p>
    </div>
  )

  return (
    <>
      <h1 className="sf-h1">Get the {STORE.name} app</h1>
      <p className="sf-muted">Shop faster and follow your orders from your Home Screen.</p>
      {ios ? [iphone, droid] : [droid, iphone]}
    </>
  )
}
