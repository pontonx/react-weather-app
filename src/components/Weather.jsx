import { BiSolidStar, BiStar } from 'react-icons/bi'
import { WiCloud, WiCloudy, WiDayCloudy, WiDayRain, WiDaySunny, WiFog, WiNightAltCloudy, WiNightAltRain, WiNightClear, WiShowers, WiSnow, WiThunderstorm } from 'react-icons/wi'

// OpenWeather icon codes: a number for the conditions, then d (day) or n (night).
const ICONS = {
  '01d': WiDaySunny, '01n': WiNightClear, '02d': WiDayCloudy, '02n': WiNightAltCloudy, '03': WiCloud, '04': WiCloudy,
  '09': WiShowers, '10d': WiDayRain, '10n': WiNightAltRain, '11': WiThunderstorm, '13': WiSnow, '50': WiFog,
}

const Icon = ({ code, size }) => {
  const Image = ICONS[code] ?? ICONS[code.slice(0, 2)] ?? WiCloud
  return <Image size={size} className={`icon icon-${code.slice(0, 2)}`} aria-hidden="true" />
}

// Adding 0 turns "-0" into "0".
const degrees = value => `${Math.round(value) + 0}°`

const Weather = ({ weather, loading, isHome, onToggleHome }) => (
  <main className="weather" aria-busy={loading}>
    {/* A new key restarts the entrance when the city changes. */}
    <section className="panel now" key={`now ${weather.city.lat},${weather.city.lon}`}>
      <h2>{weather.city.name}</h2>
      <p className="area">{[weather.city.postcode, weather.city.area].filter(Boolean).join(', ')}</p>
      <p className="area">{weather.time}</p>
      <div className="temperature">
        <Icon code={weather.icon} size={120} />
        <span>{degrees(weather.temp)}<small>C</small></span>
      </div>
      <p className="description">{weather.description}</p>
      <dl>
        <div><dt>Feels like</dt><dd>{degrees(weather.feelsLike)}</dd></div>
        <div><dt>Humidity</dt><dd>{weather.humidity}%</dd></div>
        <div><dt>Wind</dt><dd>{Math.round(weather.wind)} km/h</dd></div>
        {weather.sunrise && <div><dt>Sunrise</dt><dd>{weather.sunrise}</dd></div>}
        {weather.sunset && <div><dt>Sunset</dt><dd>{weather.sunset}</dd></div>}
      </dl>
      <button type="button" className={isHome ? 'pill home' : 'pill'} title={isHome ? 'Remove as default' : 'The app will open with this city'} onClick={onToggleHome}>
        {isHome ? <BiSolidStar size={18} aria-hidden="true" /> : <BiStar size={18} aria-hidden="true" />}
        {isHome ? 'Default city' : 'Set as default city'}
      </button>
    </section>
    <section className="panel next" key={`next ${weather.city.lat},${weather.city.lon}`} aria-labelledby="forecast">
      <h2 id="forecast">Next days</h2>
      <ol>
        {weather.days.map((day, index) => (
          <li key={day.key} style={{ '--i': index }}>
            <span className="day">{day.name}</span>
            <Icon code={day.icon} size={38} />
            <span className="description">{day.description}</span>
            <span className="range"><b>{degrees(day.max)}</b> <span>{degrees(day.min)}</span></span>
          </li>
        ))}
      </ol>
    </section>
  </main>
)

export default Weather
