import { useEffect, useRef, useState } from 'react'
import { BiCurrentLocation, BiSearchAlt } from 'react-icons/bi'
import { addPostcodes, findCities } from '../places'

const Search = ({ onSelect }) => {
  const [text, setText] = useState('')
  const [results, setResults] = useState({ query: '', cities: [] })
  const [active, setActive] = useState(0)
  const [open, setOpen] = useState(false)
  const [message, setMessage] = useState('')
  const input = useRef(null)
  const enterPressed = useRef(false)
  const wanted = text.trim()
  // While a longer version of the same text is being looked up, the earlier results stay in view.
  const cities = results.query && wanted.startsWith(results.query) ? results.cities : []
  const searching = wanted.length > 1 && results.query !== wanted && !message

  // Waits for a pause in typing; a newer search cancels the older one.
  useEffect(() => {
    if (wanted.length < 2) return
    const request = new AbortController()
    const timer = setTimeout(() => {
      findCities(wanted, request.signal)
        .then(found => {
          if (enterPressed.current && found.length) return choose(found[0])
          setResults({ query: wanted, cities: found })
          setActive(0)
          setMessage(found.length ? '' : `Nothing found for “${wanted}”. Check the spelling or the postal code.`)
          // The names show at once; missing postal codes join them a moment later.
          addPostcodes(found, request.signal, (index, postcode) =>
            setResults(({ query, cities: shown }) => ({ query, cities: query === wanted ? shown.map((city, place) => (place === index ? { ...city, postcode } : city)) : shown })),
          )
        })
        .catch(() => {
          if (!request.signal.aborted) setMessage('The search did not work. Check your connection and try again.')
        })
    }, 300)
    return () => {
      clearTimeout(timer)
      request.abort()
    }
  }, [wanted])

  const change = value => {
    enterPressed.current = false
    setText(value)
    setOpen(true)
    setMessage('')
  }

  const choose = city => {
    enterPressed.current = false
    onSelect(city)
    setText('')
    setResults({ query: '', cities: [] })
    setOpen(false)
    input.current.blur()
  }

  const press = event => {
    if (event.key === 'Escape') setOpen(false)
    // Enter before the results arrive picks the first one when they do.
    if (event.key === 'Enter' && searching) enterPressed.current = true
    if (!cities.length || (event.key === 'Enter' && searching)) return
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      setOpen(true)
      setActive((active + (event.key === 'ArrowDown' ? 1 : cities.length - 1)) % cities.length)
    }
    if (event.key === 'Enter' && open) choose(cities[active])
  }

  const locate = () => {
    setMessage('Finding your location…')
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setMessage('')
        // Your position is not saved, unlike a city you pick.
        onSelect({ lat: coords.latitude.toFixed(2), lon: coords.longitude.toFixed(2) }, false)
      },
      () => setMessage('Your location is not available. Search for a city instead.'),
      { timeout: 10000 },
    )
  }

  const expanded = open && cities.length > 0

  return (
    <div className="search" role="search">
      <div className="field">
        <BiSearchAlt size={22} aria-hidden="true" />
        <input
          ref={input}
          type="text"
          role="combobox"
          aria-label="Search for a city by name or postal code"
          aria-expanded={expanded}
          aria-controls="cities"
          aria-autocomplete="list"
          aria-activedescendant={expanded ? `city-${active}` : undefined}
          placeholder="City or postal code"
          autoComplete="off"
          spellCheck="false"
          value={text}
          onChange={event => change(event.target.value)}
          onKeyDown={press}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
        />
        <button type="button" aria-label="Use my location" title="Use my location" onClick={locate}>
          <BiCurrentLocation size={22} aria-hidden="true" />
        </button>
      </div>
      <ul id="cities" role="listbox" aria-label="Cities" hidden={!expanded}>
        {cities.map((city, index) => (
          <li
            key={`${city.lat},${city.lon}`}
            id={`city-${index}`}
            role="option"
            aria-selected={index === active}
            onPointerMove={() => setActive(index)}
            onMouseDown={event => event.preventDefault()}
            onClick={() => choose(city)}
          >
            <span className="name">{city.name}</span>
            {city.postcode && <span className="code">{city.postcode}</span>}
            <span className="area">{city.area}</span>
          </li>
        ))}
      </ul>
      {open && searching && !expanded && <p className="searching">Searching…</p>}
      <p className="hint" role="status">{message}</p>
    </div>
  )
}

export default Search
