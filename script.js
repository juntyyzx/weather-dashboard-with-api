const root = document.documentElement;
const $ = (id) => document.getElementById(id);

// localStorage can be unavailable (e.g. private mode)
const store = {
  get(key) { try { return localStorage.getItem(key); } catch { return null; } },
  set(key, value) { try { localStorage.setItem(key, value); } catch {} },
};

/* Theme */
const themeButton = $('themeToggle');
function setTheme(theme) {
  root.dataset.theme = theme;
  themeButton.setAttribute('aria-pressed', theme === 'light');
  store.set('theme', theme);
}
themeButton.addEventListener('click', () => setTheme(root.dataset.theme === 'light' ? 'dark' : 'light'));
setTheme(store.get('theme') || 'dark');

/* °C / °F */
const unitButton = $('unitToggle');
function setUnit(unit) {
  const isF = unit === 'F';
  document.querySelectorAll('[data-temp]').forEach((el) => {
    const celsius = Number(el.dataset.temp);
    const value = isF ? Math.round(celsius * 9 / 5 + 32) : celsius;
    el.textContent = value + el.dataset.suffix.replace('C', unit);
  });
  unitButton.classList.toggle('is-f', isF);
  unitButton.querySelector('.unit__text').textContent = '°' + unit;
  store.set('unit', unit);
}
unitButton.addEventListener('click', () => setUnit(unitButton.classList.contains('is-f') ? 'C' : 'F'));
setUnit(store.get('unit') === 'F' ? 'F' : 'C');

/* See All */
const list = $('countryList');
const seeAll = $('seeAll');
seeAll.addEventListener('click', () => {
  const open = list.classList.toggle('is-open');
  seeAll.setAttribute('aria-expanded', open);
  $('seeAllText').textContent = open ? 'Show Less' : 'See All';
  if (!open) list.scrollTop = 0;
});

/* Search through the countries list */
$('search').addEventListener('input', (event) => {
  const query = event.target.value.trim().toLowerCase();
  let found = 0;
  list.classList.toggle('is-searching', query !== '');
  list.querySelectorAll('.country').forEach((item) => {
    const match = item.dataset.search.toLowerCase().includes(query);
    item.hidden = !match;
    if (match) found += 1;
  });
  list.scrollTop = 0;
  $('empty').hidden = found > 0;
});

/* Forecast: select a day, scroll with wheel, drag or button */
const forecast = $('forecastList');
let startX = null;
let startScroll = 0;
let moved = false;

function selectDay(day) {
  forecast.querySelectorAll('.day').forEach((el) => el.classList.toggle('is-active', el === day));
}
forecast.addEventListener('click', (event) => {
  const day = event.target.closest('.day');
  if (day && !moved) selectDay(day);
});
forecast.addEventListener('keydown', (event) => {
  if (event.key !== 'Enter' && event.key !== ' ') return;
  event.preventDefault();
  selectDay(event.target.closest('.day'));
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
