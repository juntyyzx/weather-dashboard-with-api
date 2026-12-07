# Weather Dashboard

Дашборд прогноза погоды, сверстанный по макету из Figma. Данные берутся из открытого API Open-Meteo.

**Сайт:** https://juntyyzx.github.io/weather-dashboard-with-api/
**Макет:** https://www.figma.com/design/XUj6HyVmn2sWAqKiqYmUMT/Weather-Forecast-Dashboard--Community-?node-id=0-1

Студент: Жантай Сарыажиев, группа CSC-25 (Ala-Too International University, IT & Business College).

## Возможности

- текущая погода и прогноз на 10 дней;
- показатели дня: ветер, влажность, UV-индекс, видимость, восход и закат;
- поиск города;
- определение местоположения (кнопка ◎);
- избранные города (кнопка ☆), список хранится в браузере;
- блок «What to Wear»: совет по одежде на сегодня, клик по дню в прогнозе показывает совет на этот день;
- переключение °C / °F и тёмной / светлой темы;
- адаптивная вёрстка: десктоп 1440 px и мобильная версия 390 px.

## Технологии

HTML5, CSS3, JavaScript (Fetch API, Geolocation API, localStorage), Figma.

## Структура

```
index.html   разметка
style.css    оформление и адаптив
script.js    запросы к API, избранное, геолокация, советы по одежде
assets/      иконки и изображения из макета
```

## Используемые API

| Сервис | Для чего |
|---|---|
| [Open-Meteo Forecast](https://open-meteo.com/en/docs) | текущая погода и прогноз |
| [Open-Meteo Geocoding](https://open-meteo.com/en/docs/geocoding-api) | поиск города по названию |
| [BigDataCloud](https://www.bigdatacloud.net/) | название города по координатам |

API-ключи не нужны, секретных данных в коде нет.

Пример запроса:

```
GET https://api.open-meteo.com/v1/forecast?latitude=52.52&longitude=13.41&current=temperature_2m,wind_speed_10m
```

## Запуск локально

1. Скачайте репозиторий.
2. Откройте папку в VS Code и запустите расширение **Live Server** (кнопка «Go Live»).
3. Для геолокации нужен `https://` или `localhost`, поэтому не открывайте `index.html` двойным кликом.

Настройки (город по умолчанию и начальные избранные города) находятся в начале `script.js`.

## Деплой

Сайт опубликован на GitHub Pages: Settings → Pages → Deploy from a branch → `main` / root.

## Источники

- [Open-Meteo](https://open-meteo.com/)
- [Inter (Google Fonts)](https://fonts.google.com/specimen/Inter)
- Макет: Weather Forecast Dashboard (Figma Community)# Weather Dashboard

Дашборд прогноза погоды, сверстанный по макету из Figma. Данные берутся из открытого API Open-Meteo.

**Сайт:** https://juntyyzx.github.io/weather-dashboard-with-api/
**Макет:** https://www.figma.com/design/XUj6HyVmn2sWAqKiqYmUMT/Weather-Forecast-Dashboard--Community-?node-id=0-1

Студент: Жантай Сарыажиев, группа CSC-25 (Ala-Too International University, IT & Business College).

## Возможности

- текущая погода и прогноз на 10 дней;
- показатели дня: ветер, влажность, UV-индекс, видимость, восход и закат;
- поиск города;
- определение местоположения (кнопка ◎);
- избранные города (кнопка ☆), список хранится в браузере;
- блок «What to Wear»: совет по одежде на сегодня, клик по дню в прогнозе показывает совет на этот день;
- переключение °C / °F и тёмной / светлой темы;
- адаптивная вёрстка: десктоп 1440 px и мобильная версия 390 px.

## Технологии

HTML5, CSS3, JavaScript (Fetch API, Geolocation API, localStorage), Figma.

## Структура

```
index.html   разметка
style.css    оформление и адаптив
script.js    запросы к API, избранное, геолокация, советы по одежде
assets/      иконки и изображения из макета
```

## Используемые API

| Сервис | Для чего |
|---|---|
| [Open-Meteo Forecast](https://open-meteo.com/en/docs) | текущая погода и прогноз |
| [Open-Meteo Geocoding](https://open-meteo.com/en/docs/geocoding-api) | поиск города по названию |
| [BigDataCloud](https://www.bigdatacloud.net/) | название города по координатам |

API-ключи не нужны, секретных данных в коде нет.

Пример запроса:

```
GET https://api.open-meteo.com/v1/forecast?latitude=52.52&longitude=13.41&current=temperature_2m,wind_speed_10m
```

## Запуск локально

1. Скачайте репозиторий.
2. Откройте папку в VS Code и запустите расширение **Live Server** (кнопка «Go Live»).
3. Для геолокации нужен `https://` или `localhost`, поэтому не открывайте `index.html` двойным кликом.

Настройки (город по умолчанию и начальные избранные города) находятся в начале `script.js`.

## Деплой

Сайт опубликован на GitHub Pages: Settings → Pages → Deploy from a branch → `main` / root.

## Источники

- [Open-Meteo](https://open-meteo.com/)
- [Inter (Google Fonts)](https://fonts.google.com/specimen/Inter)
- Макет: Weather Forecast Dashboard (Figma Community)
