import { Link } from 'react-router-dom'
import { STORE } from '../config'

const WHATSAPP = import.meta.env.VITE_WHATSAPP_NUMBER

export default function Help() {
  return (
    <>
      <h1 className="sf-h1">Help &amp; support</h1>
      <div className="sf-box">
        <h2 className="sf-h3">Contact us</h2>
        {WHATSAPP
          ? <a className="sf-btn sf-btn-whatsapp" href={`https://wa.me/${WHATSAPP}`} target="_blank" rel="noreferrer">Chat on WhatsApp</a>
          : <p className="sf-muted">Contact details will be added soon.</p>}
        <p className="sf-muted small">Message us about an order, a product, or anything else you need.</p>
      </div>
      <div className="sf-box">
        <h2 className="sf-h3">How ordering works</h2>
        <ol className="sf-ol">
          <li>Choose your items and add them to your cart.</li>
          <li>At checkout, pick your delivery address and your delivery area.</li>
          <li>Choose to pay online or to pay when your order arrives.</li>
          <li>Follow your order under <Link to="/orders" className="sf-link-btn">My orders</Link>.</li>
        </ol>
      </div>
      <div className="sf-box">
        <h2 className="sf-h3">Payment</h2>
        <p>You can pay online by card, bank transfer or USSD through Paystack, or pay when your order is delivered.</p>
        <h2 className="sf-h3">Delivery</h2>
        <p>{STORE.name} delivers your order. The delivery fee depends on your area and is shown at checkout before you pay.</p>
      </div>
    </>
  )
}
