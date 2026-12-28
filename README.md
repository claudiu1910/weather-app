# Weather app

Start typing a city and its current weather appears, with an animated sky to match.

**Live:** https://claudiu1910.github.io/weather-app/

Built with plain HTML, CSS and JavaScript, starting from the day 15 "Weather app" tutorial by @codewith_random ([Instagram post](https://www.instagram.com/p/CUFUhQPFWA3/)). The code here is written from scratch.

## Run it locally

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000.

## What moves

- Eight weather types: `clear`, `partly`, `cloudy`, `fog`, `drizzle`, `rain`, `snow` and `storm`.
- The sun or moon sits where it is in that city's day, and the sky turns orange around sunrise and sunset.
- Rain, snow and clouds lean and drift with the real wind.
- Hills, trees and houses change with the weather, and windows light up after dark.

To see a scene without waiting for that weather, add it to the address. `time` can be `day`, `night`, `dawn` or `dusk`:

```
?preview=snow
?preview=clear&time=dusk
```

If your device asks for reduced motion, the scene and icons stay still.

## Files

- `script.js`: search as you type, and the weather data
- `sky.js`: the full-screen scene
- `icons.js`: the animated icons
- `style.css`: layout, sky colours and icon motion

## How it differs from the tutorial

- Weather comes from [Open-Meteo](https://open-meteo.com/) instead of OpenWeatherMap. It needs no API key, so no secret sits in public code. The free service is for non-commercial use.
- Results update while you type, so there is no need to press Enter.
- Animated icons and skies replace the static icons.
- Added: feels like, wind, humidity and the coming hours, the matched place name, loading and error messages, a visible focus ring and a layout that fits small screens.
- Fixed the "Loaction" typo in the search box.
