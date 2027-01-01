// Rain, snow or stars behind the panels, matching the current weather.
const COUNTS = { rain: 34, snow: 30, stars: 26 }

function kindOf(icon) {
  if (['09', '10', '11'].includes(icon.slice(0, 2))) return 'rain'
  if (icon.startsWith('13')) return 'snow'
  return icon === '01n' || icon === '02n' ? 'stars' : null
}

// Spreads the pieces evenly but without a visible pattern, and the same way on every render.
const spread = (index, step) => (index * step) % 1

const Sky = ({ icon }) => {
  const kind = kindOf(icon)
  if (!kind) return null
  return (
    <div className={`sky ${kind}`} aria-hidden="true">
      {Array.from({ length: COUNTS[kind] }, (_, index) => (
        <i key={index} style={{ '--x': spread(index, 0.618034), '--y': spread(index, 0.754878), '--z': spread(index, 0.569840) }} />
      ))}
    </div>
  )
}

export default Sky
