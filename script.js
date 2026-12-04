/* ========== Settings: change these if you like ========== */
const FORECAST_URL = 'https://api.open-meteo.com/v1/forecast';
const SEARCH_URL = 'https://geocoding-api.open-meteo.com/v1/search';
// City name by coordinates (Open-Meteo has no such method)
const REVERSE_URL = 'https://api.bigdatacloud.net/data/reverse-geocode-client';

// City shown on the first visit
const DEFAULT_CITY = { name: 'Bishkek', country: 'Kyrgyzstan', lat: 42.87, lon: 74.59 };
const DEFAULT_FAVORITES = [
  { name: 'Canberra', country: 'Australia', lat: -35.28, lon: 149.13 },
  { name: 'Tokyo', country: 'Japan', lat: 35.69, lon: 139.69 },
];

/* ========== Helpers ========== */
const root = document.documentElement;
const $ = (id) => document.getElementById(id);

// localStorage can be unavailable (e.g. private mode)
const store = {
  get(key, fallback) {
    try { return JSON.parse(localStorage.getItem('weather.' + key)) ?? fallback; } catch { return fallback; }
  },
  set(key, value) {
    try { localStorage.setItem('weather.' + key, JSON.stringify(value)); } catch {}
  },
};

const escapeHtml = (text) => String(text ?? '').replace(/[&<>"']/g,
  (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const isCity = (c) => c && typeof c.name === 'string' && Number.isFinite(c.lat) && Number.isFinite(c.lon);
const sameCity = (a, b) => Math.abs(a.lat - b.lat) < 0.05 && Math.abs(a.lon - b.lon) < 0.05;

async function getJson(url, params) {
  const response = await fetch(url + '?' + new URLSearchParams(params));
  if (!response.ok) throw new Error('HTTP ' + response.status);
  return response.json();
}

let statusTimer;
function showStatus(message, time = 5000) {
  clearTimeout(statusTimer);
  $('status').textContent = message;
  $('status').hidden = !message;
  if (message && time) statusTimer = setTimeout(() => showStatus(''), time);
}

/* ========== State ========== */
const savedCity = store.get('city', null);
let city = isCity(savedCity) ? savedCity : DEFAULT_CITY;
const savedFavorites = store.get('favorites', null);
let favorites = Array.isArray(savedFavorites) ? savedFavorites.filter(isCity) : DEFAULT_FAVORITES;
let unit = store.get('unit', 'C') === 'F' ? 'F' : 'C';
let favoriteWeather = [];
let weather = null;

/* ========== Theme and units ========== */
function setTheme(theme) {
  root.dataset.theme = theme;
  $('themeToggle').setAttribute('aria-pressed', theme === 'light');
  store.set('theme', theme);
}
$('themeToggle').addEventListener('click', () => setTheme(root.dataset.theme === 'light' ? 'dark' : 'light'));

const convert = (celsius) => Math.round(unit === 'F' ? celsius * 9 / 5 + 32 : celsius);
// Temperature that updates itself when the unit changes
const temp = (celsius, suffix = '°C') =>
  `<span data-temp="${Number(celsius)}" data-suffix="${suffix}">${convert(celsius)}${suffix.replace('C', unit)}</span>`;

function applyUnit() {
  document.querySelectorAll('[data-temp]').forEach((el) => {
    el.textContent = convert(Number(el.dataset.temp)) + el.dataset.suffix.replace('C', unit);
  });
  $('unitToggle').classList.toggle('is-f', unit === 'F');
  $('unitToggle').querySelector('.unit__text').textContent = '°' + unit;
}
$('unitToggle').addEventListener('click', () => {
  unit = unit === 'C' ? 'F' : 'C';
  store.set('unit', unit);
  applyUnit();
});

/* ========== Weather codes and pictures ========== */
function describe(code) {
  if (code === 0) return { text: 'Sunny', kind: 'sun' };
  if (code === 1) return { text: 'Mostly Sunny', kind: 'partly' };
  if (code === 2) return { text: 'Partly Cloudy', kind: 'partly' };
  if (code === 3) return { text: 'Cloudy', kind: 'cloud', emoji: '☁️' };
  if (code <= 48) return { text: 'Fog', kind: 'fog', emoji: '🌫️' };
  if (code <= 57) return { text: 'Drizzle', kind: 'rain' };
  if (code <= 67) return { text: code >= 65 ? 'Heavy Rain' : 'Rain', kind: 'rain' };
  if (code <= 77 || code === 85 || code === 86) return { text: 'Snow', kind: 'snow', emoji: '❄️' };
  if (code <= 82) return { text: 'Rain Showers', kind: 'rain' };
  return { text: 'Thunderstorm', kind: 'storm' };
}

const PICTURES = {
  sun: ['sun.png', 'm-sun.svg', 'm-country-sun.svg'],
  partly: ['partly-sunny.png', 'm-partly.svg', 'm-country-partly.svg'],
  rain: ['rain-cloud.png', 'm-rain.svg', 'm-rain.svg', 'm-rain-big.svg'],
  storm: ['storm.png', 'm-storm.svg', 'm-storm.svg'],
};

// place: 1 = forecast, 2 = favorites, 3 = current weather
function art(code, place) {
  const { kind, emoji, text } = describe(code);
  if (emoji) return `<span class="art art--emoji" role="img" aria-label="${text}">${emoji}</span>`;
  const files = PICTURES[kind];
  return `<span class="art art--${kind}"><picture>
    <source media="(max-width: 599px)" srcset="assets/${files[place] || files[1]}">
    <img src="assets/${files[0]}" alt="${text}"></picture></span>`;
}

/* ========== Current city ========== */
let requestId = 0;
async function loadWeather() {
  const id = ++requestId;
  $('placeName').textContent = [city.name, city.country].filter(Boolean).join(', ');
  updateFavoriteButton();
  showStatus('Loading weather…', 0);
  try {
    const data = await getJson(FORECAST_URL, {
      latitude: city.lat,
      longitude: city.lon,
      current: 'temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code,visibility,uv_index',
      daily: 'weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,uv_index_max,precipitation_probability_max',
      forecast_days: 10,
      timezone: 'auto',
    });
    if (id !== requestId) return; // another city was chosen meanwhile
    weather = data;
    render();
    showStatus('');
  } catch (error) {
    if (id !== requestId) return;
    console.error(error);
    weather = null;
    clearWeather();
    showStatus('Could not load the weather. Check your internet connection and reload the page.', 0);
  }
}

function clearWeather() {
  ['currentArt', 'currentTemp', 'condition', 'feels', 'forecastList', 'wearList', 'date', 'windNote', 'humidityNote', 'uvNote', 'visibilityNote']
    .forEach((id) => { $(id).innerHTML = ''; });
  ['dayName', 'wind', 'humidity', 'uv', 'visibility', 'sunrise', 'sunset'].forEach((id) => { $(id).textContent = '—'; });
  $('wearSummary').textContent = 'No weather data';
}

// "2026-12-04T08:15" -> "8:15 AM" (already in the city's time zone)
function clock(iso) {
  const [hours, minutes] = iso.slice(11, 16).split(':').map(Number);
  return `${hours % 12 || 12}:${String(minutes).padStart(2, '0')} ${hours < 12 ? 'AM' : 'PM'}`;
}
const toDate = (day) => new Date(day + 'T12:00');
const round = (value) => (value == null ? '—' : Math.round(value));

function render() {
  const now = weather.current;
  const days = weather.daily;
  const date = toDate(now.time.slice(0, 10));
  const hour = Number(now.time.slice(11, 13));

  $('greeting').textContent = hour >= 5 && hour < 12 ? 'Good Morning'
    : hour >= 12 && hour < 18 ? 'Good Afternoon' : 'Good Evening';
  $('dayName').textContent = date.toLocaleDateString('en-US', { weekday: 'long' });
  $('date').textContent = `${String(date.getDate()).padStart(2, '0')} ${date.toLocaleDateString('en-US', { month: 'short' })},${date.getFullYear()}`;
  $('currentArt').innerHTML = art(now.weather_code, 3);
  $('currentTemp').innerHTML = `<b>${temp(now.temperature_2m)}</b><span>/${temp(days.temperature_2m_min[0])}</span>`;
  $('condition').textContent = describe(now.weather_code).text;
  $('feels').innerHTML = 'Feels like ' + temp(now.apparent_temperature, '°');

  const time = clock(now.time);
  $('wind').textContent = now.wind_speed_10m ?? '—';
  $('windNote').textContent = time;
  $('humidity').textContent = round(now.relative_humidity_2m);
  const h = now.relative_humidity_2m;
  $('humidityNote').textContent = h < 30 ? 'Air is dry' : h <= 60 ? 'Humidity is good' : 'Humidity is high';
  $('uv').textContent = round(now.uv_index);
  const uv = now.uv_index;
  $('uvNote').textContent = uv < 3 ? 'Low UV' : uv < 6 ? 'Moderate UV' : uv < 8 ? 'High UV' : 'Very high UV';
  $('visibility').textContent = now.visibility == null ? '—' : Math.round(now.visibility / 1000);
  $('visibilityNote').textContent = time;
  $('sunrise').textContent = days.sunrise[0] ? clock(days.sunrise[0]) : '—';
  $('sunset').textContent = days.sunset[0] ? clock(days.sunset[0]) : '—';

  $('forecastList').innerHTML = days.time.map((day, i) => `
    <li class="day${i === 0 ? ' is-active' : ''}" tabindex="0" title="${describe(days.weather_code[i]).text}">
      <span class="day__name">${i === 0 ? 'Today' : toDate(day).toLocaleDateString('en-US', { weekday: 'short' })}</span>
      <span class="day__line"><img class="only-desktop" src="assets/line.svg" alt=""></span>
      ${art(days.weather_code[i], 1)}
      <span class="day__temp">${temp(days.temperature_2m_max[i])}</span>
    </li>`).join('');
  $('forecastList').scrollLeft = 0;

  renderWear(0);
}

/* ========== What to wear ========== */
function getOutfit({ feels, code, wind, uv, rainChance }) {
  const items = [];
  const add = (icon, title, text) => items.push({ icon, title, text });

  if (feels <= -10) {
    add('🧥', 'Heavy winter coat', 'Down jacket and thermal underwear');
    add('🧤', 'Hat, scarf, gloves', 'Cover your head, neck and hands');
    add('🥾', 'Insulated boots', 'Warm socks and non-slip soles');
  } else if (feels <= 5) {
    add('🧥', 'Warm coat', 'Winter jacket with a sweater under it');
    add('🧣', 'Hat and scarf', 'Take gloves too');
    add('🥾', 'Warm boots', 'Closed and waterproof is best');
  } else if (feels <= 14) {
    add('🧥', 'Light jacket', 'Jacket or trench coat over a hoodie');
    add('👖', 'Long trousers', 'Jeans or other dense fabric');
    add('👟', 'Closed shoes', 'Sneakers or boots');
  } else if (feels <= 22) {
    add('👕', 'Long sleeves', 'Shirt or sweatshirt');
    add('👖', 'Light trousers', 'Jeans or chinos');
    add('👟', 'Sneakers', 'Comfortable for walking');
  } else {
    add('👕', 'T-shirt', 'Light breathable fabric');
    add('🩳', 'Shorts or skirt', 'Loose light clothes');
    add('👡', 'Open shoes', 'Sandals or light sneakers');
  }

  const kind = describe(code).kind;
  if (kind === 'rain' || kind === 'storm' || (kind !== 'snow' && rainChance >= 60 && feels > 0)) {
    add('☂️', 'Umbrella', kind === 'storm' ? 'Thunderstorm: better stay indoors' : 'Or a waterproof jacket');
  }
  if (kind === 'snow') add('❄️', 'Waterproof layer', 'Snow: watch out for ice');
  if (wind >= 25) add('💨', 'Windbreaker', 'It is windy outside');
  if (uv >= 3) add('🕶️', 'Sun protection', 'Sunglasses and sunscreen');
  return items;
}

function renderWear(i) {
  const days = weather.daily;
  const now = weather.current;
  const today = i === 0;
  // for other days there is no "feels like", so use the average temperature
  const feels = today ? now.apparent_temperature : (days.temperature_2m_max[i] + days.temperature_2m_min[i]) / 2;
  const code = today ? now.weather_code : days.weather_code[i];
  const items = getOutfit({
    feels,
    code,
    wind: today ? now.wind_speed_10m : 0,
    uv: today ? now.uv_index : days.uv_index_max[i],
    rainChance: days.precipitation_probability_max[i],
  });
  const label = today ? 'Right now' : toDate(days.time[i]).toLocaleDateString('en-US', { weekday: 'long', day: 'numeric', month: 'short' });
  $('wearSummary').innerHTML = `${label}: ${describe(code).text}, ${today ? 'feels like' : 'average'} ${temp(feels)}`;
  $('wearList').innerHTML = items.map((item) => `
    <li class="wear__item"><span class="wear__icon" aria-hidden="true">${item.icon}</span>
      <div><h3>${item.title}</h3><p>${item.text}</p></div></li>`).join('');
}

/* ========== Favorites ========== */
const list = $('countryList');

function updateFavoriteButton() {
  const saved = favorites.some((f) => sameCity(f, city));
  const button = $('favorite');
  button.textContent = saved ? '★' : '☆';
  button.setAttribute('aria-pressed', saved);
  button.title = saved ? 'Remove from favorites' : 'Add to favorites';
  button.setAttribute('aria-label', button.title);
}

function saveFavorites() {
  store.set('favorites', favorites);
  updateFavoriteButton();
  loadFavorites();
}

$('favorite').addEventListener('click', () => {
  const saved = favorites.some((f) => sameCity(f, city));
  favorites = saved ? favorites.filter((f) => !sameCity(f, city)) : [city, ...favorites];
  saveFavorites();
});

function renderFavorites() {
  list.innerHTML = favorites.map((f, i) => {
    const data = favoriteWeather[i];
    return `
    <li class="country${i > 1 ? ' country--extra' : ''}" data-index="${i}" tabindex="0">
      <div class="country__info">
        <span class="country__land">${escapeHtml(f.country)}</span>
        <h3>${escapeHtml(f.name)}</h3>
        <span class="country__state">${data ? describe(data.current.weather_code).text : '…'}</span>
      </div>
      ${data ? art(data.current.weather_code, 2) : ''}
      <p class="country__temp">${data ? `<b>${temp(data.daily.temperature_2m_max[0], '°')}</b><span class="slash">/</span><span class="low">${temp(data.daily.temperature_2m_min[0], '°')}</span>` : '—'}</p>
      <button class="country__remove" type="button" aria-label="Remove ${escapeHtml(f.name)}">×</button>
    </li>`;
  }).join('');
  $('empty').hidden = favorites.length > 0;
  $('seeAll').hidden = favorites.length <= 2;
}

let favoritesId = 0;
async function loadFavorites() {
  const id = ++favoritesId;
  favoriteWeather = [];
  renderFavorites();
  if (!favorites.length) return;
  try {
    // one request for all cities: coordinates separated by commas
    const data = await getJson(FORECAST_URL, {
      latitude: favorites.map((f) => f.lat).join(','),
      longitude: favorites.map((f) => f.lon).join(','),
      current: 'weather_code',
      daily: 'temperature_2m_max,temperature_2m_min',
      forecast_days: 1,
      timezone: 'auto',
    });
    if (id !== favoritesId) return;
    favoriteWeather = [].concat(data);
    renderFavorites();
  } catch (error) {
    console.error(error);
  }
}

function chooseCity(next) {
  city = next;
  store.set('city', city);
  loadWeather();
}

list.addEventListener('click', (event) => {
  const item = event.target.closest('.country');
  if (!item) return;
  const index = Number(item.dataset.index);
  if (event.target.closest('.country__remove')) {
    favorites = favorites.filter((_, i) => i !== index);
    saveFavorites();
  } else {
    chooseCity(favorites[index]);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
});
list.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' && event.target.matches('.country')) event.target.click();
});

$('seeAll').addEventListener('click', () => {
  const open = list.classList.toggle('is-open');
  $('seeAll').setAttribute('aria-expanded', open);
  $('seeAllText').textContent = open ? 'Show Less' : 'See All';
  if (!open) list.scrollTop = 0;
});

/* ========== My location ========== */
function locate() {
  if (!navigator.geolocation) return showStatus('Your browser does not support geolocation.');
  const button = $('locate');
  button.classList.add('is-loading');
  button.disabled = true;
  const done = () => { button.classList.remove('is-loading'); button.disabled = false; };

  navigator.geolocation.getCurrentPosition(async ({ coords }) => {
    const found = { name: 'My location', country: '', lat: +coords.latitude.toFixed(2), lon: +coords.longitude.toFixed(2) };
    try {
      const place = await getJson(REVERSE_URL, { latitude: found.lat, longitude: found.lon, localityLanguage: 'en' });
      found.name = place.city || place.locality || found.name;
      found.country = place.countryName || '';
    } catch (error) {
      console.error(error); // the weather still works without a city name
    }
    done();
    chooseCity(found);
  }, (error) => {
    done();
    showStatus(error.code === error.PERMISSION_DENIED
      ? 'Location access is blocked. Allow it in the browser settings.'
      : 'Could not detect your location. Try again or use the search.');
  }, { timeout: 10000, maximumAge: 600000 });
}
$('locate').addEventListener('click', locate);

/* ========== City search ========== */
const input = $('search');
const results = $('results');
let found = [];
let searchTimer;
let searchId = 0;

function closeResults() { results.hidden = true; }

input.addEventListener('input', () => {
  clearTimeout(searchTimer);
  const id = ++searchId;
  found = [];
  const query = input.value.trim();
  if (query.length < 2) return closeResults();
  searchTimer = setTimeout(async () => {
    try {
      const data = await getJson(SEARCH_URL, { name: query, count: 6, language: 'en' });
      if (id !== searchId) return;
      found = (data.results || []).map((r) => ({ name: r.name, country: r.country || '', region: r.admin1 || '', lat: r.latitude, lon: r.longitude }));
      results.innerHTML = found.length
        ? found.map((r, i) => `<li><button type="button" data-index="${i}">${escapeHtml(r.name)}<small>${escapeHtml([r.region, r.country].filter(Boolean).join(', '))}</small></button></li>`).join('')
        : '<li class="results__empty">City not found</li>';
      results.hidden = false;
    } catch (error) {
      console.error(error);
      if (id === searchId) showStatus('Search is unavailable. Check your internet connection.');
    }
  }, 350);
});

function pickResult(index) {
  if (!found[index]) return;
  const { name, country, lat, lon } = found[index];
  input.value = '';
  searchId += 1;
  closeResults();
  chooseCity({ name, country, lat, lon });
}
results.addEventListener('click', (event) => {
  const button = event.target.closest('button');
  if (button) pickResult(Number(button.dataset.index));
});
input.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') pickResult(0);
  if (event.key === 'Escape') closeResults();
});
document.addEventListener('click', (event) => {
  if (!event.target.closest('.search-wrap')) closeResults();
});

/* ========== Forecast: select a day, scroll, drag ========== */
const forecast = $('forecastList');
let startX = null;
let startScroll = 0;
let moved = false;

function selectDay(day) {
  const days = [...forecast.children];
  days.forEach((el) => el.classList.toggle('is-active', el === day));
  renderWear(days.indexOf(day));
}
forecast.addEventListener('click', (event) => {
  const day = event.target.closest('.day');
  if (day && !moved) selectDay(day);
});
forecast.addEventListener('keydown', (event) => {
  const day = event.target.closest('.day');
  if (!day || (event.key !== 'Enter' && event.key !== ' ')) return;
  event.preventDefault();
  selectDay(day);
});
forecast.addEventListener('wheel', (event) => {
  if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
  const max = forecast.scrollWidth - forecast.clientWidth;
  const canScroll = event.deltaY > 0 ? forecast.scrollLeft < max - 1 : forecast.scrollLeft > 0;
  if (!canScroll) return;
  event.preventDefault();
  forecast.scrollLeft += event.deltaY;
}, { passive: false });
forecast.addEventListener('pointerdown', (event) => {
  moved = false;
  if (event.pointerType !== 'mouse' || event.button !== 0) return;
  startX = event.clientX;
  startScroll = forecast.scrollLeft;
});
window.addEventListener('pointermove', (event) => {
  if (startX === null) return;
  const delta = event.clientX - startX;
  if (Math.abs(delta) > 4) moved = true;
  forecast.classList.toggle('is-dragging', moved);
  forecast.scrollLeft = startScroll - delta;
});
window.addEventListener('pointerup', () => {
  startX = null;
  forecast.classList.remove('is-dragging');
});
$('scrollNext').addEventListener('click', () => {
  const atEnd = forecast.scrollLeft >= forecast.scrollWidth - forecast.clientWidth - 1;
  forecast.scrollTo({ left: atEnd ? 0 : forecast.scrollLeft + 144, behavior: 'smooth' });
});

/* ========== Start ========== */
setTheme(store.get('theme', 'dark') === 'light' ? 'light' : 'dark');
applyUnit();
loadWeather();
loadFavorites();