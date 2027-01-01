import { useEffect, useState } from 'react'
import { BiHomeAlt2 } from 'react-icons/bi'
import { WiCloud } from 'react-icons/wi'
import { getWeather } from './api'
import Search from './components/Search'
import Sky from './components/Sky'
import Weather from './components/Weather'
import { motionIsOn, setMotion } from './motion'

const WARSAW = { name: 'Warsaw', area: 'Masovian Voivodeship, PL', lat: 52.232, lon: 21.007 }

function read(key) {
  try {
    return JSON.parse(localStorage.getItem(key))
  } catch {
    return null
  }
}

function save(key, value) {
  try {
    if (value) localStorage.setItem(key, JSON.stringify(value))
    else localStorage.removeItem(key)
  } catch {
    // Without storage the choice lasts for this visit.
  }
}

const same = (a, b) => Boolean(a && b) && a.lat === b.lat && a.lon === b.lon

function App() {
  const [home, setHome] = useState(() => read('default-city'))
  // The default city comes first, then the last one picked.
  const [city, setCity] = useState(() => home ?? read('city') ?? WARSAW)
  const [weather, setWeather] = useState(null)
  const [status, setStatus] = useState('loading')
  const [motion, setMotionState] = useState(motionIsOn)

  // Every choice is a new object, so picking the same city again refreshes it.
  useEffect(() => {
    const request = new AbortController()
    getWeather(city, request.signal)
      .then(result => {
        setWeather(result)
        setStatus('ready')
      })
      .catch(() => {
        if (!request.signal.aborted) setStatus('error')
      })
    return () => request.abort()
  }, [city])

  const show = (next, remember = true) => {
    setStatus('loading')
    setCity({ ...next })
    if (remember) save('city', next)
  }

  const toggleHome = () => {
    const next = same(weather.city, home) ? null : weather.city
    setHome(next)
    save('default-city', next)
  }

  const toggleMotion = () => {
    setMotion(!motion)
    setMotionState(!motion)
  }

  return (
    <div className="app">
      {weather && motion && <Sky icon={weather.icon} />}
      <header>
        <h1>Weather app</h1>
        <WiCloud size={44} aria-hidden="true" />
      </header>
      <Search onSelect={show} />
      {home && !same(city, home) && (
        <button type="button" className="pill" onClick={() => show(home)}>
          <BiHomeAlt2 size={18} aria-hidden="true" />Back to {home.name}
        </button>
      )}
      {status === 'error' ? (
        <main className="panel message" role="alert">
          <p>The weather could not be loaded. Check your connection and try again.</p>
          <button type="button" onClick={() => show(city, false)}>Try again</button>
        </main>
      ) : weather ? (
        <Weather weather={weather} loading={status === 'loading'} isHome={same(weather.city, home)} onToggleHome={toggleHome} />
      ) : (
        <main className="panel message" role="status"><p>Loading the weather…</p></main>
      )}
      <footer>
        <p>Weather: <a href="https://openweathermap.org/">OpenWeather</a>. Places: <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>.</p>
        <button type="button" onClick={toggleMotion}>Turn animations {motion ? 'off' : 'on'}</button>
      </footer>
    </div>
  )
}

export default App
