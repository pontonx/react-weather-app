// A free OpenWeather key. A browser app cannot hide it, so it must never be a paid one.
const KEY = '31aabde6ba81242a9b7511f3b4e5d855'

async function get(path, params, signal) {
  const query = new URLSearchParams({ ...params, appid: KEY })
  const response = await fetch(`https://api.openweathermap.org/${path}?${query}`, { signal })
  if (!response.ok) throw Object.assign(new Error(`OpenWeather: ${response.status}`), { status: response.status })
  return response.json()
}

// The best-known place with exactly this name in any language, or null. It is not meant for half-typed names.
export async function findKnownCity(text, signal) {
  const plain = name => name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
  const [place] = await get('geo/1.0/direct', { q: text, limit: 1 }, signal)
  if (!place || ![place.name, ...Object.values(place.local_names ?? {})].some(name => plain(name) === plain(text))) return null
  return { name: place.name, area: [place.state, place.country].filter(Boolean).join(', '), lat: place.lat, lon: place.lon, manyCodes: true }
}

// Returns the place a postal code belongs to, or null when that country has no such code.
export async function findPostcode(code, country, signal) {
  try {
    const { zip, name, lat, lon } = await get('geo/1.0/zip', { zip: `${code},${country}` }, signal)
    return { name: name.replace(/^gmina /, ''), postcode: zip, area: country, lat, lon }
  } catch (error) {
    if (error.status === 404 || error.status === 400) return null
    throw error
  }
}

// Times are shifted by the city's offset and then read as UTC, which gives the local time there.
const localDate = (seconds, offset) => new Date((seconds + offset) * 1000)
const time = date => date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'UTC' })
const weekday = date => date.toLocaleDateString('en-GB', { weekday: 'long', timeZone: 'UTC' })

// The forecast comes in three-hour steps; this joins them into days.
function toDays(list, offset) {
  const days = new Map()
  for (const step of list) {
    const date = localDate(step.dt, offset)
    const key = date.toISOString().slice(0, 10)
    days.set(key, [...(days.get(key) ?? []), { date, hour: date.getUTCHours(), temp: step.main.temp, ...step.weather[0] }])
  }
  return [...days].map(([key, steps]) => {
    const noon = steps.reduce((best, step) => (Math.abs(step.hour - 13) < Math.abs(best.hour - 13) ? step : best))
    const temps = steps.map(step => step.temp)
    return { key, name: weekday(steps[0].date), description: noon.description, icon: noon.icon.replace('n', 'd'), min: Math.min(...temps), max: Math.max(...temps) }
  })
}

export async function getWeather(city, signal) {
  const { lat, lon } = city
  const params = { lat, lon, units: 'metric' }
  const [now, forecast] = await Promise.all([get('data/2.5/weather', params, signal), get('data/2.5/forecast', params, signal)])
  const today = localDate(now.dt, now.timezone).toISOString().slice(0, 10)
  return {
    // A position from the browser has no name yet, so it takes the nearest one OpenWeather knows.
    city: { ...city, name: city.name ?? now.name, area: city.area ?? now.sys.country },
    time: `${weekday(localDate(now.dt, now.timezone))}, ${time(localDate(now.dt, now.timezone))}`,
    temp: now.main.temp,
    description: now.weather[0].description,
    icon: now.weather[0].icon,
    feelsLike: now.main.feels_like,
    humidity: now.main.humidity,
    wind: now.wind.speed * 3.6,
    sunrise: now.sys.sunrise ? time(localDate(now.sys.sunrise, now.timezone)) : null,
    sunset: now.sys.sunset ? time(localDate(now.sys.sunset, now.timezone)) : null,
    days: toDays(forecast.list, now.timezone).filter(day => day.key > today).slice(0, 5),
  }
}
