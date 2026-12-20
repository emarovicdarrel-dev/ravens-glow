import { STORE } from '../config'

export default function Privacy() {
  return (
    <>
      <h1 className="sf-h1">Privacy policy</h1>
      <div className="sf-box sf-prose">
        <p>This explains what {STORE.name} collects when you use our website and app, and how it is used.</p>

        <h2 className="sf-h3">What we collect</h2>
        <ul>
          <li>Your name, phone number and email address when you create an account.</li>
          <li>Delivery addresses you save or enter at checkout.</li>
          <li>Your orders, your wishlist and the items in your cart.</li>
          <li>If you turn on notifications in the app, an identifier for your phone, used only to send you alerts.</li>
        </ul>

        <h2 className="sf-h3">How we use it</h2>
        <p>We use your information to process and deliver your orders, to contact you about them, and, if you choose, to send you order updates and news about the store.</p>

        <h2 className="sf-h3">Who handles it</h2>
        <ul>
          <li>Payments are handled by Paystack. We never see or store your card details.</li>
          <li>Your account and order data is stored with Supabase.</li>
          <li>App notifications are delivered through Google Firebase Cloud Messaging.</li>
        </ul>
        <p>We do not sell your personal information.</p>

        <h2 className="sf-h3">Your choices</h2>
        <ul>
          <li>You can change your details and addresses under My account.</li>
          <li>You can turn notifications off at any time under Notification preferences.</li>
          <li>To ask us to delete your account and data, contact us through the Help page.</li>
        </ul>

        <h2 className="sf-h3">Contact</h2>
        <p>Questions about this policy can be sent to us through the Help page.</p>
      </div>
    </>
  )
}
