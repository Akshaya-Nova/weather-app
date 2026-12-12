// Keep API addresses in one place
var API = {
  geocode: "https://geocoding-api.open-meteo.com/v1/search",
  forecast: "https://api.open-meteo.com/v1/forecast"
};
var STORAGE_KEY = "lastCity";

var form = document.getElementById("form");
var cityInput = document.getElementById("city");
var button = document.getElementById("search-btn");
var statusEl = document.getElementById("status");
var resultsEl = document.getElementById("results");
var currentEl = document.getElementById("current");
var forecastEl = document.getElementById("forecast");
var loading = false;

// Weather codes to text labels (no emoji) and a colour group
var WEATHER = {
  0: ["Clear sky", "clear"], 1: ["Mainly clear", "clear"],
  2: ["Partly cloudy", "cloud"], 3: ["Overcast", "cloud"],
  45: ["Fog", "fog"], 48: ["Freezing fog", "fog"],
  51: ["Light drizzle", "rain"], 53: ["Drizzle", "rain"], 55: ["Heavy drizzle", "rain"],
  56: ["Freezing drizzle", "rain"], 57: ["Freezing drizzle", "rain"],
  61: ["Light rain", "rain"], 63: ["Rain", "rain"], 65: ["Heavy rain", "rain"],
  66: ["Freezing rain", "rain"], 67: ["Freezing rain", "rain"],
  71: ["Light snow", "snow"], 73: ["Snow", "snow"], 75: ["Heavy snow", "snow"],
  77: ["Snow grains", "snow"],
  80: ["Light showers", "rain"], 81: ["Rain showers", "rain"], 82: ["Heavy showers", "rain"],
  85: ["Snow showers", "snow"], 86: ["Heavy snow showers", "snow"],
  95: ["Thunderstorm", "storm"], 96: ["Thunderstorm with hail", "storm"],
  99: ["Thunderstorm with hail", "storm"]
};

function weatherInfo(code) {
  return WEATHER[code] || ["Unknown", "cloud"];
}

// Fetch helper: separates network problems from server problems
async function getJSON(url, failMessage) {
  var res;
  try {
    res = await fetch(url);
  } catch (e) {
    throw new Error("Network problem. Check your internet connection and try again.");
  }
  if (!res.ok) throw new Error(failMessage);
  return res.json();
}

async function findCity(name) {
  var url = API.geocode + "?count=1&language=en&format=json&name=" + encodeURIComponent(name);
  var data = await getJSON(url, "The search service is not responding.");
  if (!data.results || !data.results.length) {
    throw new Error("City not found. Check the spelling and try again.");
  }
  var c = data.results[0];
  return { name: c.name, country: c.country || "", lat: c.latitude, lon: c.longitude };
}

async function getWeather(lat, lon) {
  var url = API.forecast + "?latitude=" + lat + "&longitude=" + lon +
    "&current=temperature_2m,weather_code" +
    "&daily=weather_code,temperature_2m_max,temperature_2m_min" +
    "&forecast_days=5&timezone=auto";
  return getJSON(url, "Could not load the forecast.");
}

// Build elements with textContent (never innerHTML)
function el(tag, className, text) {
  var node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function renderCurrent(city, weather) {
  var info = weatherInfo(weather.current.weather_code);
  var unit = weather.current_units.temperature_2m;
  var place = city.country ? city.name + ", " + city.country : city.name;
  currentEl.className = "current " + info[1];
  currentEl.replaceChildren(
    el("p", "place", place),
    el("p", "temp", Math.round(weather.current.temperature_2m) + unit),
    el("p", "label", info[0])
  );
}

function renderForecast(weather) {
  var d = weather.daily;
  var unit = weather.daily_units.temperature_2m_max;
  var cards = d.time.map(function (day, i) {
    var info = weatherInfo(d.weather_code[i]);
    var date = new Date(day + "T00:00:00");
    var card = el("article", "day " + info[1]);
    card.append(
      el("h3", "", date.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" })),
      el("p", "label", info[0]),
      el("p", "", "High " + Math.round(d.temperature_2m_max[i]) + unit),
      el("p", "", "Low " + Math.round(d.temperature_2m_min[i]) + unit)
    );
    return card;
  });
  forecastEl.replaceChildren(...cards);
}

function showStatus(message, type) {
  statusEl.textContent = message;
  statusEl.className = "status " + (type || "");
}

function setBusy(on) {
  loading = on;
  button.disabled = on;
  button.textContent = on ? "Searching..." : "Search";
}

function saveCity(name) {
  try { localStorage.setItem(STORAGE_KEY, name); } catch (e) {}
}

function loadCity() {
  try { return localStorage.getItem(STORAGE_KEY) || ""; } catch (e) { return ""; }
}

async function search(name) {
  if (loading) return;
  name = name.trim();

  if (!name) {
    resultsEl.hidden = true;
    showStatus("Type a city name.", "error");
    return;
  }
  if (name.length < 2) {
    resultsEl.hidden = true;
    showStatus("Type at least 2 letters.", "error");
    return;
  }

  setBusy(true);
  showStatus("Loading...", "loading");
  try {
    var city = await findCity(name);
    var weather = await getWeather(city.lat, city.lon);
    renderCurrent(city, weather);
    renderForecast(weather);
    resultsEl.hidden = false;
    showStatus("Showing the latest weather for " + city.name + ".", "");
    saveCity(city.name);
  } catch (err) {
    resultsEl.hidden = true;
    showStatus(err.message, "error");
  } finally {
    setBusy(false);
  }
}

// The API is called only when the form is submitted, never on every key press
form.addEventListener("submit", function (e) {
  e.preventDefault();
  search(cityInput.value);
});

// Remember the last city
var last = loadCity();
if (last) {
  cityInput.value = last;
  search(last);
} else {
  showStatus("Search for a city to see the weather.", "");
}