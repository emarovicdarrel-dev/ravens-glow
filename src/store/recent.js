const KEY = 'rg-recent'

export function getRecent() {
  try { return JSON.parse(localStorage.getItem(KEY)) || [] } catch { return [] }
}
export function addRecent(slug) {
  try {
    const list = [slug, ...getRecent().filter((s) => s !== slug)].slice(0, 12)
    localStorage.setItem(KEY, JSON.stringify(list))
  } catch { /* storage unavailable */ }
}
export function clearRecent() {
  try { localStorage.removeItem(KEY) } catch { /* ignore */ }
}
