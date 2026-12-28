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
    // The hourly list reaches half a day back, and a day past the current hour.
    past_hours: 12,
    forecast_hours: 25,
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

const thisHour = (forecast) => forecast.hourly.time.findLastIndex((hour) => asUtc(hour) <= cityNow(forecast));
const weekday = (time) => new Date(asUtc(time)).toLocaleDateString("en-GB", { weekday: "short", timeZone: "UTC" });

// Every hour, past and coming, in a strip that scrolls.
function hourly(forecast) {
  const { time, temperature_2m, weather_code, is_day } = forecast.hourly;
  const { current } = forecast;
  const now = thisHour(forecast);

  const strip = element("ul", "strip");
  strip.tabIndex = 0;
  strip.ariaLabel = "Hour by hour";

  time.forEach((hour, i) => {
    // "Now" repeats the big reading above, so the two never disagree.
    const isNow = i === now;
    const [label, scene] = conditionFor(isNow ? current.weather_code : weather_code[i]);
    const degrees = isNow ? Math.floor(current.temperature_2m) : Math.round(temperature_2m[i]);
    const at = hour.slice(11, 16);

    strip.append(
      element(
        "li",
        isNow ? "now" : i < now ? "past" : "",
        // Midnight shows the day that is starting.
        element("span", "", isNow ? "Now" : at === "00:00" ? weekday(hour) : at),
        weatherIcon(scene, (isNow ? current.is_day : is_day[i]) === 1),
        element("span", "visually-hidden", label),
        element("strong", "", `${degrees}°`),
      ),
    );
  });

  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const arrow = (direction, name, sign) => {
    const button = element("button", "step", sign);
    button.type = "button";
    button.ariaLabel = name;
    // Moves by almost a stripful, keeping one hour in view.
    button.addEventListener("click", () => {
      const left = direction * (strip.clientWidth - strip.firstElementChild.offsetWidth);
      strip.scrollBy({ left, behavior: calm.matches ? "auto" : "smooth" });
    });
    return button;
  };
  const back = arrow(-1, "Earlier hours", "‹");
  const ahead = arrow(1, "Later hours", "›");
  const sync = () => {
    back.disabled = strip.scrollLeft < 1;
    ahead.disabled = strip.scrollLeft > strip.scrollWidth - strip.clientWidth - 1;
  };
  strip.addEventListener("scroll", sync, { passive: true });
  new ResizeObserver(sync).observe(strip);

  // Most mouse wheels only turn up and down, so that moves the hours too.
  strip.addEventListener(
    "wheel",
    (event) => {
      if (Math.abs(event.deltaX) >= Math.abs(event.deltaY)) return;
      const turn = event.deltaY * (event.deltaMode === 1 ? 16 : 1);
      const room = turn > 0 ? strip.scrollWidth - strip.clientWidth - strip.scrollLeft : strip.scrollLeft;
      if (room < 1) return; // At either end, the page scrolls as usual.
      event.preventDefault();
      strip.scrollLeft += turn;
    },
    { passive: false },
  );

  return {
    panel: element("div", "hours panel", back, strip, ahead),
    // Starts at this hour, with one earlier hour showing. Call once on the page.
    settle() {
      const item = strip.children[now];
      if (item) strip.scrollLeft = item.offsetLeft - item.offsetWidth;
      sync();
    },
  };
}

function showWeather(place, forecast) {
  const { current } = forecast;
  const [label, scene] = conditionFor(current.weather_code);
  const temperature = Math.floor(current.temperature_2m);
  const isDay = current.is_day === 1;
  const { phase, arc } = readSun(forecast);

  // "mumb", "mumba" and "mumbai" find the same place. Redraw only when
  // something changes, so the animations don't restart on every letter.
  const signature = [place.id, label, scene, phase, isDay, temperature, thisHour(forecast)].join("|");
  if (signature === onScreen) return;
  onScreen = signature;

  const localTime = () => `Local time ${clockTime(cityNow(forecast))}`;
  const time = element("p", "time", localTime());
  clearInterval(clock);
  clock = setInterval(() => (time.textContent = localTime()), 10_000);

  const hours = hourly(forecast);
  main.replaceChildren(
    element(
      "div",
      "weather",
      heading(scene, isDay, ...countingNumber(temperature)),
      element("p", "condition", label),
      element("p", "place", [place.name, place.country].filter(Boolean).join(", ")),
      time,
      details(current),
      hours.panel,
    ),
  );
  hours.settle();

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
  setSky(preview, phase, arcs[phase], 14, landmarks.preview(params.get("place")));
} else {
  showIdle();
}
