const PUBLIC_KEY = import.meta.env.VITE_PAYSTACK_PUBLIC_KEY

function loadScript() {
  return new Promise((resolve, reject) => {
    if (window.PaystackPop) return resolve()
    const s = document.createElement('script')
    s.src = 'https://js.paystack.co/v1/inline.js'
    s.onload = resolve
    s.onerror = () => reject(new Error('Could not load the payment window. Please check your connection.'))
    document.body.appendChild(s)
  })
}

// Opens the Paystack popup. Payment confirmation is done by the server-side webhook,
// never by this browser callback.
export async function startPayment({ email, order, onSuccess, onClose }) {
  if (!PUBLIC_KEY) throw new Error('Online payment is not configured yet.')
  await loadScript()
  const handler = window.PaystackPop.setup({
    key: PUBLIC_KEY,
    email,
    amount: Math.round(Number(order.total) * 100),
    currency: 'NGN',
    ref: `BR${order.order_number}-${Date.now()}`,
    metadata: { order_id: order.id },
    callback: function () { onSuccess && onSuccess() },
    onClose: function () { onClose && onClose() },
  })
  handler.openIframe()
}
