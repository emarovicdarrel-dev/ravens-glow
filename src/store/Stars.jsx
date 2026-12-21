export default function Stars({ value = 0, size = '1rem' }) {
  const v = Math.max(0, Math.min(5, Number(value) || 0))
  return (
    <span className="sf-stars" style={{ fontSize: size }} role="img" aria-label={`${v.toFixed(1)} out of 5 stars`}>
      <span className="sf-stars-bg">★★★★★</span>
      <span className="sf-stars-fill" style={{ width: `${(v / 5) * 100}%` }}>★★★★★</span>
    </span>
  )
}

export function StarInput({ value, onChange }) {
  return (
    <div className="sf-starinput" role="radiogroup" aria-label="Your rating">
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} type="button" role="radio" aria-checked={value === n} aria-label={`${n} star${n > 1 ? 's' : ''}`}
          className={n <= value ? 'on' : ''} onClick={() => onChange(n)}>★</button>
      ))}
    </div>
  )
}
