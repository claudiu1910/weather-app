const main = document.getElementById("main");
const form = document.getElementById("form");
const search = document.getElementById("search");

const geocodeUrl = (city) =>
  `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=en&format=json`;

const weatherUrl = (latitude, longitude) =>
  `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,weather_code,is_day`;

// OpenWeatherMap draws a clear night as a plain dark disc, which looks like
// a missing image, so that one icon is a crescent drawn here instead.
const moon = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M58 22a29 29 0 1 0 20 44a24 24 0 0 1-20-44z" fill="#48484a"/></svg>',
)}`;

const iconUrl = (icon, isDay) => {
  if (icon === "01" && !isDay) return moon;
  return `https://openweathermap.org/img/wn/${icon}${isDay ? "d" : "n"}@2x.png`;
};

// Open-Meteo reports WMO weather codes. Each one maps to a condition name
// and an OpenWeatherMap icon, the icon set used in the original tutorial.
const conditions = {
  0: ["Clear", "01"],
  1: ["Clear", "02"],
  2: ["Clouds", "03"],
  3: ["Clouds", "04"],
  45: ["Fog", "50"],
  48: ["Fog", "50"],
  51: ["Drizzle", "09"],
  53: ["Drizzle", "09"],
  55: ["Drizzle", "09"],
  56: ["Drizzle", "09"],
  57: ["Drizzle", "09"],
  61: ["Rain", "10"],
  63: ["Rain", "10"],
  65: ["Rain", "10"],
  66: ["Rain", "13"],
  67: ["Rain", "13"],
  71: ["Snow", "13"],
  73: ["Snow", "13"],
  75: ["Snow", "13"],
  77: ["Snow", "13"],
  80: ["Rain", "09"],
  81: ["Rain", "09"],
  82: ["Rain", "09"],
  85: ["Snow", "13"],
  86: ["Snow", "13"],
  95: ["Thunderstorm", "11"],
  96: ["Thunderstorm", "11"],
  99: ["Thunderstorm", "11"],
};

let request;

async function getJson(url, signal) {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`Request failed: ${response.status}`);
  return response.json();
}

async function getWeatherByLocation(city) {
  // A newer search cancels the older one, so a slow reply can't overwrite it.
  request?.abort();
  request = new AbortController();
  const { signal } = request;

  showMessage("Loading…");

  try {
    const { results } = await getJson(geocodeUrl(city), signal);
    const place = results?.[0];

    if (!place) {
      showMessage(`No place called “${city}” found. Check the spelling, or try the city name on its own.`);
      return;
    }

    const { current } = await getJson(weatherUrl(place.latitude, place.longitude), signal);
    addWeatherToPage(place, current);
  } catch (error) {
    if (error.name === "AbortError") return;
    showMessage("Couldn’t get the weather. Check your connection and search again.");
  }
}

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

function addWeatherToPage(place, current) {
  const [condition, icon] = conditions[current.weather_code] ?? ["Unknown", "03"];
  const temperature = Math.floor(current.temperature_2m);

  const heading = element("h2");
  const images = [0, 1].map(() => {
    const image = element("img");
    image.src = iconUrl(icon, current.is_day);
    image.alt = "";
    return image;
  });
  heading.append(images[0], `${temperature}°C`, images[1]);

  const weather = element("div", "weather");
  weather.append(
    heading,
    element("small", "", condition),
    element("p", "place", [place.name, place.country].filter(Boolean).join(", ")),
  );

  main.replaceChildren(weather);
}

function showMessage(text) {
  main.replaceChildren(element("p", "message", text));
}

form.addEventListener("submit", (event) => {
  event.preventDefault();

  const city = search.value.trim();
  if (city) getWeatherByLocation(city);
});
