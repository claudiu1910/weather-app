const main = document.getElementById("main");
const form = document.getElementById("form");
const search = document.getElementById("search");

const geocodeUrl = (city) =>
  `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=en&format=json`;

const weatherUrl = (latitude, longitude) =>
  `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,weather_code,is_day`;

// Open-Meteo reports WMO weather codes. Each one maps to the name shown on
// screen and the animation that goes with it.
const conditions = {
  0: ["Clear", "clear"],
  1: ["Clear", "partly"],
  2: ["Clouds", "partly"],
  3: ["Clouds", "cloudy"],
  45: ["Fog", "fog"],
  48: ["Fog", "fog"],
  51: ["Drizzle", "drizzle"],
  53: ["Drizzle", "drizzle"],
  55: ["Drizzle", "drizzle"],
  56: ["Drizzle", "drizzle"],
  57: ["Drizzle", "drizzle"],
  61: ["Rain", "rain"],
  63: ["Rain", "rain"],
  65: ["Rain", "rain"],
  66: ["Rain", "rain"],
  67: ["Rain", "rain"],
  71: ["Snow", "snow"],
  73: ["Snow", "snow"],
  75: ["Snow", "snow"],
  77: ["Snow", "snow"],
  80: ["Rain", "rain"],
  81: ["Rain", "rain"],
  82: ["Rain", "rain"],
  85: ["Snow", "snow"],
  86: ["Snow", "snow"],
  95: ["Thunderstorm", "storm"],
  96: ["Thunderstorm", "storm"],
  99: ["Thunderstorm", "storm"],
};

const TYPING_PAUSE_MS = 250;
const CACHE_MS = 10 * 60 * 1000;
const cache = new Map();

let request;
let timer;
let onScreen = "";

async function getJson(url, signal) {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`Request failed: ${response.status}`);
  return response.json();
}

// Answers are kept for ten minutes, so deleting a letter doesn't ask again.
async function findWeather(city, signal) {
  const key = city.toLowerCase();
  const saved = cache.get(key);
  if (saved && Date.now() - saved.at < CACHE_MS) return saved.found;

  const { results } = await getJson(geocodeUrl(city), signal);
  const place = results?.[0];
  let found = null;

  if (place) {
    const { current } = await getJson(weatherUrl(place.latitude, place.longitude), signal);
    found = { place, current };
  }

  cache.set(key, { at: Date.now(), found });
  return found;
}

async function lookUp(city) {
  // A newer search cancels the older one, so a slow reply can't overwrite it.
  request?.abort();
  request = new AbortController();
  const { signal } = request;
  form.classList.add("busy");

  // While someone is still typing, an older answer may arrive first. Show it if
  // it found a place, but don't report a failure for text that has moved on.
  const isCurrent = () => city === search.value.trim();

  try {
    const found = await findWeather(city, signal);
    if (found) showWeather(found.place, found.current);
    else if (isCurrent()) showMessage(`No place matches “${city}”. Check the spelling.`);
  } catch (error) {
    if (error.name !== "AbortError" && isCurrent()) {
      showMessage("Couldn’t get the weather. Check your connection and press Enter to try again.");
    }
  } finally {
    if (request.signal === signal) form.classList.remove("busy");
  }
}

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

function showWeather(place, current) {
  const [label, scene] = conditions[current.weather_code] ?? ["Unknown", "cloudy"];
  const temperature = Math.floor(current.temperature_2m);
  const isDay = current.is_day === 1;

  // "mumb", "mumba" and "mumbai" find the same place. Redraw only when
  // something changes, so the animations don't restart on every letter.
  const signature = [place.id, label, scene, isDay, temperature].join("|");
  if (signature === onScreen) return;
  onScreen = signature;

  const caption = [place.name, place.country].filter(Boolean).join(", ");
  showCard(`${temperature}°C`, label, caption, scene, isDay);
}

function showCard(headline, label, caption, scene, isDay) {
  const heading = element("h2");
  heading.append(weatherIcon(scene, isDay), headline, weatherIcon(scene, isDay));

  const card = element("div", "weather");
  card.append(heading, element("small", "", label), element("p", "place", caption));

  main.replaceChildren(card);
  setSky(scene, isDay);
}

function setSky(scene, isDay) {
  if (scene) {
    Object.assign(document.body.dataset, { scene, time: isDay ? "day" : "night" });
  } else {
    delete document.body.dataset.scene;
    delete document.body.dataset.time;
  }
  sky.show(scene, isDay);
}

function showMessage(text) {
  onScreen = "";
  setSky();
  main.replaceChildren(element("p", "message", text));
}

function reset() {
  request?.abort();
  form.classList.remove("busy");
  onScreen = "";
  setSky();
  main.replaceChildren();
}

search.addEventListener("input", () => {
  clearTimeout(timer);

  const city = search.value.trim();
  // The place search needs at least two letters.
  if (city.length < 2) reset();
  else timer = setTimeout(lookUp, TYPING_PAUSE_MS, city);
});

// Enter skips the typing pause.
form.addEventListener("submit", (event) => {
  event.preventDefault();
  clearTimeout(timer);

  const city = search.value.trim();
  if (city) lookUp(city);
});

// ?preview=snow (add &time=night) shows one animation without live data.
const previews = {
  clear: "Clear",
  partly: "Partly cloudy",
  cloudy: "Clouds",
  fog: "Fog",
  drizzle: "Drizzle",
  rain: "Rain",
  snow: "Snow",
  storm: "Thunderstorm",
};
const params = new URLSearchParams(location.search);
const preview = params.get("preview");

if (Object.hasOwn(previews, preview)) {
  const isDay = params.get("time") !== "night";
  showCard("Preview", previews[preview], "Animation preview, not live weather", preview, isDay);
}
