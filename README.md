# Weather app

My first React project: the current weather and a five-day forecast for any city, with data from [OpenWeather](https://openweathermap.org/). City names and postal codes come from [OpenStreetMap](https://www.openstreetmap.org/copyright) through [Photon](https://photon.komoot.io/), with [Open-Meteo](https://open-meteo.com/en/docs/geocoding-api) and Nominatim as fallbacks.

**[Open the live app](https://pontonx.github.io/react-weather-app/)**

- City search by name or postal code. Suggestions show the postal code and county, so places with the same name are easy to tell apart
- Temperature, conditions, humidity, wind, sunrise and sunset in the city's own time
- Weather for your location, if you allow it
- A default city to open with. Without one, the app opens with the last city you picked
- Light animations that match the weather, with a switch to turn them off

## Run it locally

```sh
npm install
npm start
```

`npm run deploy` builds the app and publishes it to the `gh-pages` branch.
