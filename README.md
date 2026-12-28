# Weather app

Search a city and see its current temperature and conditions.

**Live:** https://claudiu1910.github.io/weather-app/

Built with plain HTML, CSS and JavaScript, following the day 15 "Weather app" tutorial by @codewith_random ([Instagram post](https://www.instagram.com/p/CUFUhQPFWA3/)). The code here is written from scratch.

## Run it locally

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000.

## How it differs from the tutorial

- Weather comes from [Open-Meteo](https://open-meteo.com/) instead of OpenWeatherMap. It needs no API key, so no secret sits in public code. The free service is for non-commercial use.
- The icons are still OpenWeatherMap's, except the clear-night one, which is redrawn as a crescent.
- The background matches the tutorial's preview video. Its CSS declares a grey gradient, but with a misspelling that stops it from rendering.
- Added: the matched place name, loading and error messages, a visible focus ring and a layout that fits small screens.
- Fixed the "Loaction" typo in the search box.
