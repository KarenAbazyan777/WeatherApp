# 🌤️ Weather, anywhere

[![CI](https://github.com/KarenAbazyan777/WeatherApp/actions/workflows/ci.yml/badge.svg)](https://github.com/KarenAbazyan777/WeatherApp/actions/workflows/ci.yml)

A full-stack weather app: current conditions, hourly forecasts for today and tomorrow, and a 15-day outlook for any city in the world. Users can create an account (with email confirmation) and save their favourite places.

**🔗 Live demo: [yeghanak.vercel.app](https://yeghanak.vercel.app)**  ·  *yeghanak* (եղանակ) is Armenian for “weather”

<p>
  <img src="docs/screenshots/now.png" alt="Current weather in Yerevan" width="49%">
  <img src="docs/screenshots/weekly-dark.png" alt="7-day forecast in dark mode, with rain falling in the background" width="49%">
</p>
<p>
  <img src="docs/screenshots/today-hy.png" alt="Hourly forecast in Armenian" width="66%">
  <img src="docs/screenshots/phone-ru.png" alt="Phone view in Russian" width="32%">
</p>

## Features

**Weather**
- Search any city with **suggestions while typing** (keyboard ↑ ↓ Enter supported)
- **📍 My location** – weather where you are (browser geolocation)
- Now · Today · Tomorrow (every 3 hours) · 7 days · 15 days · any single day
- **°C / °F** switch
- The **background follows the weather**: sunny, night with stars, clouds, falling rain, snow, fog

**Accounts**
- Sign up with **email confirmation**, sign in, **forgot / reset password** by email
- Save favourite places, remove them, delete the account

**Interface**
- **Three languages: English, Русский, Հայերեն** (remembered, first guess from the browser)
- **Dark mode** (follows the system setting on the first visit)
- Responsive: works on phones from 360 px wide
- Shareable URLs (`/now/Yerevan`, `/weekly/Paris,FR`) – refresh and Back work

## Tech stack

| Part | Technologies |
|---|---|
| Frontend | React 18, React Router 6, MobX, Material UI (forms), plain CSS with design tokens |
| Backend | Node.js 22, Express 4, MongoDB + Mongoose, JWT, bcrypt, Nodemailer / Brevo API, helmet, express-rate-limit |
| Weather data | OpenWeatherMap (now), WeatherAPI (hourly), Visual Crossing (15 days), Open-Meteo (city search) |
| Hosting | Vercel (frontend), Render (backend), MongoDB Atlas (database), Brevo (email) |
| Tests | Jest + React Testing Library |

## Architecture

```mermaid
flowchart LR
    U[Browser] --> F["Frontend<br/>React · Vercel"]
    F -- "weather and city search" --> W["OpenWeatherMap<br/>WeatherAPI<br/>Visual Crossing<br/>Open-Meteo"]
    F -- "REST + JWT<br/>accounts, places" --> B["Backend<br/>Node + Express · Render"]
    B --> DB[("MongoDB Atlas")]
    B -- "confirmation and<br/>reset emails" --> M["Brevo"]
```

The frontend calls the weather APIs directly; the backend only handles accounts, saved places and emails.

## Engineering highlights

- **Request cache** – weather answers are kept for 10 minutes and shared between tabs. The 7-day, 15-day and single-day pages use one request; Today and Tomorrow share another. Switching tabs is instant and costs no API calls.
- **Code splitting** – every page is lazy-loaded and weather icons are served as files instead of being bundled: the first download went from **180 kB to 74 kB** (gzipped).
- **Security**
  - JWT auth; the user always comes from the token, never from the request body
  - passwords hashed with bcrypt; email-confirmation and reset links are one-time and stored only as SHA-256 hashes
  - rate limits on sign-in, sign-up, reset and confirmation; helmet headers; 10 kB body limit
  - inputs checked against NoSQL injection (`{"$gt": ""}`) and for type and length (an object instead of text gets 400, not 500)
  - a password reset ends every earlier session (`tokenVersion` in the JWT)
  - names and links are HTML-escaped in emails
  - sign in, password reset and “send the link again” give the same answer whether the email is registered or not, and the response time does not give it away: sign in always runs one bcrypt check, the other two answer first and send the email in the background
  - **known trade-off:** sign up answers 409 “email already exists”, so it does reveal registered emails. This is kept on purpose for a clear sign-up experience; it is limited by the sign-up rate limit (5 per hour per IP). The stricter option would be to always answer “check your email” and notify the owner instead.
- **Atomic database updates** – saved places use MongoDB `$push` / `$pull` in one query, so two requests at the same time can't overwrite each other.
- **Email on a free host** – Render's free plan blocks SMTP ports, so production email goes through Brevo's HTTPS API; locally it can use Gmail SMTP or just print the links to the console. `/health` reports whether email works (details only in the server logs).
- **Translations without a library** – a 40-line `useT()` hook with three dictionaries. The weather APIs have no Armenian, so condition texts (“Light rain” → “Թույլ անձրև”) and Armenian dates are translated in the app. A test checks that all languages have exactly the same keys.
- **Friendly on a sleeping server** – Render's free plan sleeps after 15 minutes; the site wakes it up on load, and My account explains the wait instead of showing a silent spinner.

## API

| Method | Path | Auth | Purpose |
|---|---|---|---|
| POST | `/auth/signup` | – | create an account, send a confirmation email |
| POST | `/auth/verifyemail` | – | confirm the email with the one-time token |
| POST | `/auth/resendverification` | – | send the confirmation link again |
| POST | `/auth/signin` | – | returns a JWT (24 h) |
| POST | `/auth/forgotpassword` | – | email a one-time reset link |
| POST | `/auth/resetpassword` | – | set a new password with the reset token |
| GET | `/auth/myaccount` | JWT | account data and saved places |
| POST | `/auth/places` | JWT | save a place |
| POST | `/auth/deleteplaces` | JWT | remove a place |
| POST | `/auth/deleteaccount` | JWT | delete the account |
| GET | `/health` | – | server, database and email status |

## Project structure

```
back/                     Node + Express API
  index.js                start: read .env, connect to MongoDB, open the port
  app.js                  the Express app: security headers, CORS, routes, error handler
  router/router.js        routes + which ones need login / rate limits
  controller/             request handlers (sign up, sign in, places, emails...)
  models/User.js          Mongoose schema
  middleware/             JWT check, rate limits
  utils/mailer.js         email via Brevo API, SMTP or console
  tests/api.test.js       end-to-end API tests on an in-memory MongoDB
front/                    React app
  src/components/         pages and UI pieces
  src/helpers/hooks/      useWeather (cache), usePlace, useCitySuggestions
  src/state/              MobX stores (search, user, settings)
  src/i18n/               en / ru / hy texts and the useT() hook
  src/index.css           all styles, light and dark themes
docs/screenshots/         images used in this README
```

## Run it locally

Requirements: **Node.js 22** and a MongoDB database (a free [MongoDB Atlas](https://www.mongodb.com/atlas) cluster works).

```bash
git clone https://github.com/KarenAbazyan777/WeatherApp.git
cd WeatherApp

# Backend
cd back
cp .env.example .env      # fill in DB_URL and JWT_ACCESS_SECRET
npm install
npm run dev               # http://localhost:5000

# Frontend (second terminal)
cd front
cp .env.example .env      # add the three free weather API keys
npm install
npm start                 # http://localhost:3000
```

Email is optional: without it, confirmation and password-reset links are printed in the backend terminal. See `back/.env.example` for Brevo and Gmail settings.

## Tests

**Backend – 35 end-to-end tests** (Node's built-in test runner, a real Express app on an in-memory MongoDB, no external database needed):

```bash
cd back
npm test
```

- **Sign up and email confirmation** – one-time links, “send again” replaces the old link, accounts created before confirmation existed still work
- **Sign in** – same answer for a wrong password and an unknown email, case-insensitive email
- **Protected routes** – need a valid JWT; the password hash and tokens are never sent
- **Saved places** – duplicates refused; 10 parallel requests: exactly one saved for the same place, none lost for different places
- **Password reset** – one-time token, old password stops working
- **Input checks** – objects or numbers instead of text get 400, names with HTML are refused, two sign-ups with the same email at the same moment give 201 + 409, email HTML is escaped
- **Hardening** – NoSQL-injection attempts, broken JSON, oversized bodies, security headers, and the brute-force limit (429 after 10 failed sign-ins)

**Frontend – 44 tests** (Jest + React Testing Library):

```bash
cd front
npm test
```

- **My account** – waits for a sleeping server, shows the explanation after 4 s, gives up with “Try again” after 75 s (fake timers)
- **Translations** – every language has the same keys and `{placeholders}`; weather texts and Armenian dates are translated correctly
- **Sign in / Sign up / Reset password** – Enter submits, the right message for each server error, no page reloads, “password changed” after a reset
- **Weather errors** – only an unknown city opens “not found”; offline or a server problem shows “Try again”; failed city searches are not cached
- **City names in any language** – non-Latin names (“иджеван”, “Իջևան,AM”) are turned into English first, because one API silently picks a wrong town for them; a Latin name an API does not know is asked again by its English name; suggestions are searched in the language of the typed letters; a saved place is stored under one spelling (“Իջևան”, “иджеван”, “Ijevan” → `IJEVAN,AM`), so it is not saved twice
- **Routing** – city names with `/ ? #` survive the URL; after a crash, another page can be opened
- **Validation** – names in any alphabet, email and password rules (password at most 72 bytes, like the server)

**CI:** GitHub Actions runs both test suites and the production build on every push (`.github/workflows/ci.yml`).

## Deployment

| Service | What runs there | Notes |
|---|---|---|
| Vercel | frontend (`front/`) | `vercel.json` sends every path to `index.html` |
| Render | backend (`back/`) | Node 22, health check `/health`, `TRUST_PROXY=1` |
| MongoDB Atlas | database | network access open to the backend |
| Brevo | emails | HTTPS API, because Render's free plan blocks SMTP |
| UptimeRobot | pings `/health` every 5 min | keeps the free backend awake |

Every push to `main` deploys both parts automatically.

## Author

**Karen Abazyan** · [GitHub](https://github.com/KarenAbazyan777)

I used an AI assistant to help with some parts of the project.
