// =====================================================
//  STEP 1: Replace YOUR_API_KEY_HERE with your key
//  Get free key at: https://openweathermap.org/api
// =====================================================

const API_KEY = "74b9c41da75757c7fde389ec5e6ed4ef";
const BASE    = "https://api.openweathermap.org/data/2.5";

// ---------- Weather icon map ----------
const ICONS = {
  "clear sky":            "☀️",
  "few clouds":           "🌤️",
  "scattered clouds":     "⛅",
  "broken clouds":        "🌥️",
  "overcast clouds":      "☁️",
  "light rain":           "🌦️",
  "moderate rain":        "🌧️",
  "heavy intensity rain": "⛈️",
  "shower rain":          "🌧️",
  "light shower rain":    "🌦️",
  "thunderstorm":         "⛈️",
  "light snow":           "🌨️",
  "snow":                 "❄️",
  "mist":                 "🌫️",
  "fog":                  "🌫️",
  "haze":                 "🌫️",
  "drizzle":              "🌦️",
  "dust":                 "🌪️",
  "tornado":              "🌪️",
};

function getIcon(desc) {
  const d = desc.toLowerCase();
  for (const [key, icon] of Object.entries(ICONS)) {
    if (d.includes(key)) return icon;
  }
  if (d.includes("rain"))  return "🌧️";
  if (d.includes("cloud")) return "☁️";
  if (d.includes("storm")) return "⛈️";
  if (d.includes("snow"))  return "❄️";
  if (d.includes("clear")) return "☀️";
  return "🌡️";
}

// ---------- Safe setText (fixes the null bug) ----------
function setText(id, value) {
  const el = document.getElementById(id);
  if (el) el.textContent = value;
}

// ---------- Helpers ----------
function fmt12(unix, offset) {
  const d = new Date((unix + offset) * 1000);
  let h = d.getUTCHours(), m = d.getUTCMinutes();
  const ampm = h >= 12 ? "PM" : "AM";
  h = h % 12 || 12;
  return `${h}:${String(m).padStart(2, "0")} ${ampm}`;
}

function dayName(unix) {
  return new Date(unix * 1000).toLocaleDateString("en-US", { weekday: "short" });
}

function showEl(el, display = "flex") { if (el) el.style.display = display; }
function hideEl(el)                   { if (el) el.style.display = "none"; }

// ---------- DOM refs (grabbed after DOM loads) ----------
let cityInput, errorBanner, errorText, loader, weatherContent;

function initRefs() {
  cityInput      = document.getElementById("cityInput");
  errorBanner    = document.getElementById("errorBanner");
  errorText      = document.getElementById("errorText");
  loader         = document.getElementById("loader");
  weatherContent = document.getElementById("weatherContent");
}

// ---------- UI states ----------
function setLoading(on) {
  if (on) { showEl(loader); hideEl(weatherContent); }
  else    { hideEl(loader); }
}

function showError(msg) {
  if (!errorText || !errorBanner) return;
  errorText.textContent = msg;
  showEl(errorBanner);
  errorBanner.style.animation = "none";
  errorBanner.offsetHeight;
  errorBanner.style.animation = "shake 0.35s ease";
}

function hideError() { hideEl(errorBanner); }

// ---------- Populate current weather ----------
function populateCurrent(data) {
  const tz = data.timezone;

  setText("cityName",      data.name);
  setText("cityMeta",      `${data.sys.country}  ·  ${new Date().toLocaleDateString("en-US",{weekday:"long",month:"long",day:"numeric"})}`);
  setText("weatherIconBig", getIcon(data.weather[0].description));
  setText("tempValue",      Math.round(data.main.temp));
  setText("tempHi",        `↑ ${Math.round(data.main.temp_max)}°`);
  setText("tempLo",        `↓ ${Math.round(data.main.temp_min)}°`);
  setText("feelsLike",     `Feels like ${Math.round(data.main.feels_like)}°C`);
  setText("conditionBadge", data.weather[0].description);

  const hum = data.main.humidity;
  setText("humidity", hum + "%");
  const humBar = document.getElementById("humidityBar");
  if (humBar) humBar.style.width = hum + "%";

  const windKph  = Math.round(data.wind.speed * 3.6);
  const dirs     = ["N","NE","E","SE","S","SW","W","NW"];
  const windDir  = data.wind.deg !== undefined ? dirs[Math.round(data.wind.deg / 45) % 8] : "—";
  setText("wind",    windKph + " km/h");
  setText("windDir", "Direction: " + windDir);
  setText("visibility", data.visibility ? (data.visibility / 1000).toFixed(1) + " km" : "—");
  setText("pressure",   data.main.pressure + " hPa");
  setText("sunrise",    fmt12(data.sys.sunrise, tz));
  setText("sunset",     fmt12(data.sys.sunset,  tz));
}

// ---------- Populate 5-day forecast ----------
function populateForecast(list) {
  const byDay = {};
  list.forEach(item => {
    const key  = new Date(item.dt * 1000).toDateString();
    const hour = new Date(item.dt * 1000).getHours();
    if (!byDay[key] || Math.abs(hour - 12) < Math.abs(new Date(byDay[key].dt * 1000).getHours() - 12)) {
      byDay[key] = item;
    }
  });

  const days  = Object.values(byDay).slice(0, 5);
  const today = new Date().toDateString();
  const grid  = document.getElementById("forecastRow");
  if (!grid) return;
  grid.innerHTML = "";

  days.forEach(day => {
    const isToday = new Date(day.dt * 1000).toDateString() === today;
    const card    = document.createElement("div");
    card.className = "forecast-day" + (isToday ? " today" : "");
    card.innerHTML = `
      <div class="fd-day">${isToday ? "Now" : dayName(day.dt)}</div>
      <span class="fd-icon">${getIcon(day.weather[0].description)}</span>
      <span class="fd-temp">${Math.round(day.main.temp)}°</span>
      <span class="fd-feels">↑${Math.round(day.main.temp_max)}° ↓${Math.round(day.main.temp_min)}°</span>
    `;
    grid.appendChild(card);
  });
}

// ---------- Main fetch ----------
async function getWeather() {
  const city = cityInput ? cityInput.value.trim() : "";
  if (!city) { if (cityInput) cityInput.focus(); return; }

  hideError();
  setLoading(true);
  hideEl(weatherContent);

  try {
    // 1. Validate API key
    if (!API_KEY || API_KEY === "YOUR_API_KEY_HERE") {
      throw new Error("Please add your API key in script.js (line 1)");
    }

    // 2. Current weather
    const curRes = await fetch(
      `${BASE}/weather?q=${encodeURIComponent(city)}&appid=${API_KEY}&units=metric`
    );
    if (!curRes.ok) {
      if (curRes.status === 401) throw new Error("Invalid API key. Check script.js line 1.");
      if (curRes.status === 404) throw new Error(`"${city}" not found. Check the spelling.`);
      throw new Error("Something went wrong. Try again.");
    }
    const curData = await curRes.json();
    populateCurrent(curData);

    // 3. 5-day forecast

    const foreRes = await fetch(
      `${BASE}/forecast?q=${encodeURIComponent(city)}&appid=${API_KEY}&units=metric`
    );
    if (foreRes.ok) {
      const foreData = await foreRes.json();
      populateForecast(foreData.list);
    }

    // 4. Show everything
    if (weatherContent) {
      showEl(weatherContent, "flex");
      weatherContent.style.flexDirection = "column";
      weatherContent.scrollIntoView({ behavior: "smooth", block: "start" });
    }

  } catch (err) {
    showError(err.message || "Unable to fetch weather. Try again.");
  } finally {
    setLoading(false);
  }
}

// ---------- Quick city ----------
function searchCity(name) {
  if (cityInput) cityInput.value = name;
  getWeather();
}

// ---------- Boot ----------
window.addEventListener("DOMContentLoaded", () => {
  initRefs();
  if (cityInput) {
    cityInput.focus();
    cityInput.addEventListener("keydown", e => {
      if (e.key === "Enter") getWeather();
    });
  }
});