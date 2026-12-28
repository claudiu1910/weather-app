const main = document.getElementById("main");
const form = document.getElementById("form");
const search = document.getElementById("search");

const geocodeUrl = (city) =>
  `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=en&format=json`;

const weatherUrl = (latitude, longitude) =>
  "https://api.open-meteo.com/v1/forecast?" +
  new URLSearchParams({
    latitude,
    longitude,
    current:
      "temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,is_day,wind_speed_10m,wind_direction_10m",
    hourly: "temperature_2m,weather_code,is_day",
    daily: "sunrise,sunset",
    timezone: "auto",
    forecast_days: 2,
  });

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
const conditionFor = (code) => conditions[code] ?? ["Unknown", "cloudy"];

const TYPING_PAUSE_MS = 250;
const CACHE_MS = 10 * 60 * 1000;
const MINUTE = 60 * 1000;
const DAY = 24 * 60 * MINUTE;
const HINT = "Type a city to see its sky";
const cache = new Map();

let request;
let timer;
let clock;
let onScreen = "";
let lastTemperature = 0;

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
  const found = place
    ? { place, forecast: await getJson(weatherUrl(place.latitude, place.longitude), signal) }
    : null;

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
    if (found) showWeather(found.place, found.forecast);
    else if (isCurrent()) showIdle(`No place matches “${city}”. Check the spelling.`);
  } catch (error) {
    if (error.name !== "AbortError" && isCurrent()) {
      showIdle("Couldn’t get the weather. Check your connection and press Enter to try again.");
    }
  } finally {
    if (request.signal === signal) form.classList.remove("busy");
  }
}

function element(tag, className, ...children) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.append(...children);
  return node;
}

// The API gives times as the city's own clock. Reading them all as UTC keeps
// the sums simple, whatever time zone the visitor is in.
const asUtc = (time) => Date.parse(`${time}Z`);
const cityNow = (forecast) => Date.now() + forecast.utc_offset_seconds * 1000;
const clockTime = (milliseconds) => new Date(milliseconds).toISOString().slice(11, 16);

// Works out whether it is day, night, sunrise or sunset there, and how far the
// sun (or moon) has crossed the sky.
function readSun(forecast) {
  const now = cityNow(forecast);
  const rises = forecast.daily.sunrise.map(asUtc);
  const sets = forecast.daily.sunset.map(asUtc);
  const near = (times) => times.some((time) => Math.abs(now - time) <= 45 * MINUTE);

  // Near the poles there are days with no sunrise or sunset. The API then gives
  // times that are equal, or a full day apart.
  const daylight = sets[0] - rises[0];
  if (!(daylight > 0 && daylight < DAY)) {
    return { phase: forecast.current.is_day ? "day" : "night", arc: 0.5 };
  }

  let phase = forecast.current.is_day ? "day" : "night";
  if (near(rises)) phase = "dawn";
  else if (near(sets)) phase = "dusk";

  let [from, to] = [rises[0], sets[0]];
  if (phase === "night") {
    [from, to] = now < rises[0] ? [sets[0] - DAY, rises[0]] : [sets[0], rises[1]];
  }
  const travelled = (now - from) / (to - from);
  const arc = Number.isFinite(travelled) ? Math.min(1, Math.max(0, travelled)) : 0.5;

  return { phase, arc };
}

function setSky(scene, phase, arc, wind, place) {
  // Only open skies turn orange at sunrise and sunset.
  const golden = phase === "dawn" || phase === "dusk";
  if (golden && !["clear", "partly", "cloudy"].includes(scene)) phase = arc > 0 && arc < 1 ? "day" : "night";

  Object.assign(document.body.dataset, { scene, time: phase });
  sky.show(scene, { phase, arc, wind, place });
}

// Before a search, the sky follows the visitor's own clock.
function showIdle(message = HINT) {
  onScreen = "";
  clearInterval(clock);
  main.replaceChildren(element("p", "message", message));

  const date = new Date();
  const hour = date.getHours() + date.getMinutes() / 60;
  let phase = "night";
  if (hour >= 6 && hour < 8) phase = "dawn";
  else if (hour >= 8 && hour < 17) phase = "day";
  else if (hour >= 17 && hour < 19) phase = "dusk";
  const arc = phase === "night" ? ((hour - 19 + 24) % 24) / 11 : (hour - 6) / 13;

  setSky(phase === "day" ? "partly" : "clear", phase, Math.min(1, Math.max(0, arc)), 4);
}

// The big temperature counts from the last city's value to the new one.
function countingNumber(to) {
  const from = lastTemperature;
  lastTemperature = to;
  const moving = element("span", "", `${from}°C`);
  moving.ariaHidden = "true";

  if (from === to || matchMedia("(prefers-reduced-motion: reduce)").matches) {
    moving.textContent = `${to}°C`;
  } else {
    let start;
    const step = (now) => {
      start ??= now;
      const done = Math.min(1, (now - start) / 700);
      moving.textContent = `${Math.round(from + (to - from) * (1 - (1 - done) ** 3))}°C`;
      if (done < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  return [moving, element("span", "visually-hidden", `${to}°C`)];
}

function heading(scene, isDay, ...content) {
  return element("h2", "", weatherIcon(scene, isDay), element("span", "", ...content), weatherIcon(scene, isDay));
}

function details(current) {
  const stat = (name, ...value) =>
    element("div", "", element("dt", "", name), element("dd", "", ...value));

  // The arrow points the way the wind is blowing.
  const arrow = element("span", "arrow", "↑");
  arrow.style.rotate = `${current.wind_direction_10m + 180}deg`;
  arrow.ariaHidden = "true";

  return element(
    "dl",
    "stats panel",
    stat("Feels like", `${Math.round(current.apparent_temperature)}°`),
    stat("Wind", arrow, `${Math.round(current.wind_speed_10m)} km/h`),
    stat("Humidity", `${Math.round(current.relative_humidity_2m)}%`),
  );
}

// Six steps of three hours, starting with the next full hour.
function hourly(forecast) {
  const { time, temperature_2m, weather_code, is_day } = forecast.hourly;
  const now = cityNow(forecast);
  const first = time.findIndex((hour) => asUtc(hour) > now);
  const list = element("ul", "hours panel");
  list.ariaLabel = "Coming hours";

  for (let i = first; first >= 0 && i < time.length && list.children.length < 6; i += 3) {
    const [label, scene] = conditionFor(weather_code[i]);
    list.append(
      element(
        "li",
        "",
        element("span", "", time[i].slice(11, 16)),
        weatherIcon(scene, is_day[i] === 1),
        element("span", "visually-hidden", label),
        element("strong", "", `${Math.round(temperature_2m[i])}°`),
      ),
    );
  }
  return list;
}

function showWeather(place, forecast) {
  const { current } = forecast;
  const [label, scene] = conditionFor(current.weather_code);
  const temperature = Math.floor(current.temperature_2m);
  const isDay = current.is_day === 1;
  const { phase, arc } = readSun(forecast);

  // "mumb", "mumba" and "mumbai" find the same place. Redraw only when
  // something changes, so the animations don't restart on every letter.
  const signature = [place.id, label, scene, phase, isDay, temperature].join("|");
  if (signature === onScreen) return;
  onScreen = signature;

  const localTime = () => `Local time ${clockTime(cityNow(forecast))}`;
  const time = element("p", "time", localTime());
  clearInterval(clock);
  clock = setInterval(() => (time.textContent = localTime()), 10_000);

  main.replaceChildren(
    element(
      "div",
      "weather",
      heading(scene, isDay, ...countingNumber(temperature)),
      element("p", "condition", label),
      element("p", "place", [place.name, place.country].filter(Boolean).join(", ")),
      time,
      details(current),
      hourly(forecast),
    ),
  );

  // Wind direction is where it comes from, so a west wind blows to the right.
  const wind = -Math.sin((current.wind_direction_10m * Math.PI) / 180) * current.wind_speed_10m;
  setSky(scene, phase, arc, wind, place);
}

function reset() {
  request?.abort();
  form.classList.remove("busy");
  // Leave the hint alone if it is already showing, as on the first letter typed.
  if (main.textContent !== HINT) showIdle();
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

// ?preview=snow (add &time=night, dawn or dusk, and &place=tokyo) shows one
// scene without live data.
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
const previewPlaces = {
  newyork: { id: 5128581, population: 8_804_190 },
  tokyo: { id: 1850147, population: 9_733_276 },
  london: { id: 2643743, population: 8_961_989 },
  paris: { id: 2988507, population: 2_138_551 },
  dubai: { id: 292223, population: 3_790_000 },
  bucharest: { id: 683506, population: 1_877_155 },
};
const params = new URLSearchParams(location.search);
const preview = params.get("preview");

if (Object.hasOwn(previews, preview)) {
  const arcs = { day: 0.3, night: 0.3, dawn: 0.04, dusk: 0.96 };
  const phase = Object.hasOwn(arcs, params.get("time")) ? params.get("time") : "day";
  main.replaceChildren(
    element(
      "div",
      "weather",
      heading(preview, phase !== "night", "Preview"),
      element("p", "condition", previews[preview]),
      element("p", "place", "Animation preview, not live weather"),
    ),
  );
  const name = params.get("place");
  const place = Object.hasOwn(previewPlaces, name) ? previewPlaces[name] : undefined;
  setSky(preview, phase, arcs[phase], 14, place);
} else {
  showIdle();
}
