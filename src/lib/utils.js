const naira = new Intl.NumberFormat('en-NG', {
  style: 'currency',
  currency: 'NGN',
  maximumFractionDigits: 0,
})
export const formatNaira = (n) => naira.format(Number(n) || 0)

export const uid = () =>
  (globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`)

export function makeSlug(name) {
  const base = name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
  return `${base || 'item'}-${Math.random().toString(36).slice(2, 6)}`
}

// Resize and compress before upload to save the store owner's mobile data.
export async function compressImage(file, maxSize = 1200, quality = 0.8) {
  const bmp = await createImageBitmap(file)
  const scale = Math.min(1, maxSize / Math.max(bmp.width, bmp.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bmp.width * scale)
  canvas.height = Math.round(bmp.height * scale)
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height)
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Image compression failed'))), 'image/jpeg', quality)
  )
}

export function whatsappLink(phone, text = '') {
  let digits = String(phone || '').replace(/\D/g, '')
  if (digits.startsWith('0')) digits = '234' + digits.slice(1)
  return `https://wa.me/${digits}${text ? `?text=${encodeURIComponent(text)}` : ''}`
}

export const label = (s) => String(s || '').replace(/_/g, ' ')

// Must match the price logic inside the place_order() database function.
export const unitPrice = (variant, product) =>
  Number(variant?.price_override ?? product?.sale_price ?? product?.base_price ?? 0)

// Readable URL-friendly name for categories (stays fixed when a category is renamed).
export function slugify(name) {
  const s = name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')
  return s || `category-${Math.random().toString(36).slice(2, 6)}`
}
