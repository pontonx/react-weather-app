// City search on OpenStreetMap data through Photon (https://photon.komoot.io), which needs no key.
// It is a free shared service, so the app asks as little as it can and has a fallback when there is no answer.
import { findKnownCity, findPostcode } from './api'

const KINDS = ['city', 'town', 'village', 'hamlet', 'municipality', 'suburb'].map(kind => ['osm_tag', `place:${kind}`])
const LIMIT = 6

// After a failure the app uses the fallbacks for a while instead of waiting for Photon at every search.
const PAUSE = 5 * 60 * 1000
let pausedUntil = 0

async function photon(path, params, signal) {
  if (Date.now() < pausedUntil) throw new Error('Photon is paused')
  try {
    const response = await fetch(`https://photon.komoot.io/${path}?${new URLSearchParams([...params, ['lang', 'en']])}`, { signal: AbortSignal.any([signal, AbortSignal.timeout(3000)]) })
    if (!response.ok) throw new Error(`Photon: ${response.status}`)
    return (await response.json()).features.map(({ properties, geometry }) => ({ ...properties, lat: geometry.coordinates[1], lon: geometry.coordinates[0] }))
  } catch (error) {
    if (!signal.aborted) pausedUntil = Date.now() + PAUSE
    throw error
  }
}

// Nominatim allows one request a second, so these wait in line.
let line = Promise.resolve()
function nominatimPostcode({ lat, lon }, signal) {
  const turn = line.then(async () => {
    if (signal.aborted) throw signal.reason
    const response = await fetch(`https://nominatim.openstreetmap.org/reverse?${new URLSearchParams({ lat, lon, format: 'jsonv2', zoom: 18 })}`, { signal })
    return (await response.json()).address?.postcode
  })
  line = turn.catch(() => {}).then(() => (signal.aborted ? null : new Promise(resolve => setTimeout(resolve, 1100))))
  return turn
}

const plain = text => text.normalize('NFD').replace(/\p{M}/gu, '').replaceAll('ł', 'l').replaceAll('Ł', 'L').toLowerCase()

const toCity = place => ({
  name: place.name,
  postcode: place.postcode,
  area: [place.county, place.state, place.countrycode].filter((part, index, all) => part && part !== place.name && all.indexOf(part) === index).join(', '),
  lat: place.lat,
  lon: place.lon,
  // A large city has many codes, so a single one would say nothing about it.
  manyCodes: place.osm_value === 'city',
  town: place.osm_value === 'town',
})

const near = (a, b) => Math.abs(a.lat - b.lat) < 0.03 && Math.abs(a.lon - b.lon) < 0.05
// Same name close together is one place listed twice. Farther apart it is a namesake, and both stay.
const unique = cities => cities.filter((city, index) => cities.findIndex(other => other.name === city.name && near(other, city)) === index)

// Many towns and villages have no code of their own in the data, but the houses in them do.
const codes = new Map()
async function withPostcode(city, signal) {
  if (city.postcode || city.manyCodes) return city
  const key = `${city.lat},${city.lon}`
  if (!codes.has(key)) {
    try {
      const around = (await photon('reverse', [['lat', city.lat], ['lon', city.lon], ['radius', 3], ['limit', 10]], signal)).filter(place => place.postcode)
      codes.set(key, (around.find(place => place.city === city.name) ?? around[0])?.postcode)
    } catch {
      codes.set(key, await nominatimPostcode(city, signal))
    }
  }
  return { ...city, postcode: codes.get(key) }
}

const attempt = (city, signal) => withPostcode(city, signal).catch(() => city)

// Looks up missing codes only where a name repeats, because that is where they help, and reports each as it arrives.
export function addPostcodes(cities, signal, onPostcode) {
  cities.forEach(async (city, index) => {
    if (city.postcode || !cities.some(other => other !== city && other.name === city.name)) return
    const { postcode } = await attempt(city, signal)
    if (postcode && !signal.aborted) onPostcode(index, postcode)
  })
}

// The same digits can be a code in several countries.
function countriesFor(code) {
  if (/^\d{2}-\d{3}$/.test(code)) return ['PL']
  const own = new Intl.Locale(navigator.language).region
  return [...new Set([own, ...(/^\d{5}$/.test(code) ? ['PL', 'DE', 'US', 'FR'] : /[a-z]/i.test(code) ? ['GB'] : [])].filter(Boolean))]
}

async function findByPostcode(code, signal) {
  const found = await Promise.all(countriesFor(code).map(country => findPostcode(country === 'PL' && /^\d{5}$/.test(code) ? `${code.slice(0, 2)}-${code.slice(2)}` : code, country, signal)))
  const cities = await Promise.all(found.filter(Boolean).map(async place => {
    if (place.area !== 'PL') return [place]
    // In Poland one code often covers several places, so this lists those that share it, towns first.
    const around = await photon('reverse', [['lat', place.lat], ['lon', place.lon], ['radius', 10], ['limit', 15], ['layer', 'city']], signal).catch(() => [])
    const nearby = around.map(other => toCity(other))
    const main = { ...place, area: [around[0]?.state, 'PL'].filter(Boolean).join(', ') }
    const towns = await Promise.all(nearby.filter(other => other.town).slice(0, 2).map(other => attempt(other, signal)))
    const sharing = [...towns, ...nearby.filter(other => !other.town)].filter(other => other.postcode === place.postcode)
    return [...sharing, ...(sharing.some(other => other.name === main.name) ? [] : [main])]
  }))
  return cities.flat()
}

async function findPlaces(name, signal) {
  try {
    return unique((await photon('api', [['q', name], ['limit', 12], ...KINDS], signal)).map(toCity))
  } catch (error) {
    if (signal.aborted) throw error
    // The fallback has no Polish postal codes, but it names the commune and county.
    const response = await fetch(`https://geocoding-api.open-meteo.com/v1/search?${new URLSearchParams({ name, count: 10 })}`, { signal })
    if (!response.ok) throw new Error(`Open-Meteo: ${response.status}`)
    return ((await response.json()).results ?? []).filter(place => place.feature_code.startsWith('PPL')).map(place => ({
      name: place.name,
      postcode: place.postcodes?.length === 1 ? place.postcodes[0] : undefined,
      area: [place.admin3, place.admin2, place.admin1, place.country_code].filter((part, index, all) => part && part !== place.name && all.indexOf(part) === index).join(', '),
      lat: place.latitude,
      lon: place.longitude,
      manyCodes: place.population > 100000,
    }))
  }
}

export async function findCities(text, signal) {
  const code = text.match(/\b\d{2}-?\d{3}\b/)?.[0] ?? (/\d/.test(text) ? text : null)
  const name = code ? text.replace(code, '').replace(/[,\s]+/g, ' ').trim() : text
  const sameName = city => plain(city.name).startsWith(plain(name))
  if (code) {
    const cities = unique(await findByPostcode(code, signal))
    if (cities.length || !name) return [...cities.filter(sameName), ...cities.filter(city => !sameName(city))].slice(0, LIMIT)
  }
  const [known, places] = await Promise.all([findKnownCity(name, signal).catch(() => null), findPlaces(name, signal)])
  if (!known) return places.slice(0, LIMIT)
  // The well-known one goes first: for "Tokyo" that is the capital, not a village of the same name.
  const first = places.find(place => Math.abs(place.lat - known.lat) < 0.1 && Math.abs(place.lon - known.lon) < 0.1) ?? known
  return [first, ...places.filter(place => place !== first)].slice(0, LIMIT)
}
