# AeroCast — Live Global & Local Weather Dashboard

A responsive, modern weather forecast web application built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, and **Lucide React**. Developed as **Project 5 (Weather App with API Integration)** for the Frontend Web Development Internship at **SkillInfyTech IT Solutions Private Limited**.

## Live Demo
- **Deployed App:** [https://aerocast-weather-app.vercel.app](https://aerocast-weather-app.vercel.app)

## Screenshots

### Desktop Dashboard
![AeroCast Desktop Weather Dashboard](./public/screenshots/desktop-home.png)

### Live Location Autocomplete
![AeroCast Live Search Autocomplete](./public/screenshots/autocomplete-search.png)

### Mobile Responsive View
![AeroCast Mobile View](./public/screenshots/mobile-view.png)

## Features
- **Global & Local Search with Live Autocomplete:** Search any city, town, or neighborhood worldwide with real-time type-to-search dropdown suggestions powered by the **Open-Meteo Geocoding API** and an **OpenStreetMap Nominatim API** fallback for smaller towns and villages.
- **Current Weather & Atmospheric Metrics:** Displays live temperature, feels-like temperature, weather condition status, humidity, wind speed, max UV index, and surface pressure with clear location headers.
- **Hourly & Multi-Day Forecasts:** Includes an 8-hour temperature and precipitation outlook alongside a 6-day daily high/low forecast.
- **GPS Location Detection:** One-click current location weather using browser geolocation and reverse geocoding.
- **Unit Switching & Recent History:** Toggle seamlessly between **°C** and **°F**, switch between quick preset locations, and revisit recently searched places saved in `localStorage`.
- **Responsive Design:** Adapts cleanly across mobile, tablet, and desktop screens with a bright mint-lime and coral-pink glassmorphic UI.

## Tech Stack
- **Framework:** Next.js 15+ (App Router)
- **Language:** TypeScript
- **Styling:** Tailwind CSS
- **Icons:** Lucide React
- **APIs:** Open-Meteo Weather API, Open-Meteo Geocoding API, OpenStreetMap Nominatim API

## Getting Started

1. **Clone the repository:**
   ```bash
   git clone [https://github.com/dharsini1210-pixel/aerocast-weather-app.git](https://github.com/dharsini1210-pixel/aerocast-weather-app.git)
   cd aerocast-weather-app

Install dependencies:
    npm install

Run the development server:
    npm run dev
    Open http://localhost:3000 in your browser.
