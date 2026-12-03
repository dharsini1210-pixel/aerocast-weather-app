"use client";

import React, { useEffect, useState, useCallback, useRef } from "react";
import {
  Search,
  MapPin,
  Wind,
  Droplets,
  Thermometer,
  Sun,
  Cloud,
  CloudSun,
  CloudRain,
  CloudDrizzle,
  CloudSnow,
  CloudLightning,
  CloudFog,
  Gauge,
  RefreshCw,
  AlertCircle,
  Clock,
  Navigation,
  X,
} from "lucide-react";
import {
  GeoLocation,
  WeatherBundle,
  fetchWeatherForLocation,
  getWeatherMeta,
  reverseGeocodeCoords,
  searchCity,
  searchCitySuggestions,
} from "@/lib/weather";

const PRESET_CITIES: GeoLocation[] = [
  { id: 1264527, name: "Chennai", country: "India", admin1: "Tamil Nadu", latitude: 13.0878, longitude: 80.2785 },
  { id: 1273865, name: "Coimbatore", country: "India", admin1: "Tamil Nadu", latitude: 11.0168, longitude: 76.9558 },
  { id: 1277333, name: "Bengaluru", country: "India", admin1: "Karnataka", latitude: 12.9719, longitude: 77.5937 },
  { id: 2643743, name: "London", country: "United Kingdom", admin1: "England", latitude: 51.5085, longitude: -0.1257 },
  { id: 1850147, name: "Tokyo", country: "Japan", admin1: "Tokyo", latitude: 35.6895, longitude: 139.6917 },
];

const RECENT_STORAGE_KEY = "aerocast_recent_cities_v2";

function WeatherGlyph({ code, className = "w-6 h-6" }: { code: number; className?: string }) {
  const { category } = getWeatherMeta(code);
  switch (category) {
    case "clear":
      return <Sun className={`${className} text-amber-500`} />;
    case "partly-cloudy":
      return <CloudSun className={`${className} text-rose-500`} />;
    case "cloudy":
      return <Cloud className={`${className} text-emerald-600`} />;
    case "fog":
      return <CloudFog className={`${className} text-teal-600`} />;
    case "drizzle":
      return <CloudDrizzle className={`${className} text-emerald-500`} />;
    case "rain":
      return <CloudRain className={`${className} text-pink-600`} />;
    case "snow":
      return <CloudSnow className={`${className} text-lime-600`} />;
    case "thunder":
      return <CloudLightning className={`${className} text-fuchsia-600`} />;
  }
}

export default function AeroCastDashboard() {
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState<GeoLocation[]>([]);
  const [showDropdown, setShowDropdown] = useState(false);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);
  const [unit, setUnit] = useState<"C" | "F">("C");
  const [weather, setWeather] = useState<WeatherBundle | null>(null);
  const [recentCities, setRecentCities] = useState<GeoLocation[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const searchBoxRef = useRef<HTMLDivElement>(null);

  const formatTemp = (celsius: number) => {
    const val = unit === "C" ? celsius : (celsius * 9) / 5 + 32;
    return `${Math.round(val)}°`;
  };

  const saveRecentCity = useCallback((loc: GeoLocation) => {
    setRecentCities((prev) => {
      const filtered = prev.filter((item) => item.name.toLowerCase() !== loc.name.toLowerCase());
      const updated = [loc, ...filtered].slice(0, 5);
      try {
        localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(updated));
      } catch {
        // Ignore storage errors
      }
      return updated;
    });
  }, []);

  const loadByLocation = useCallback(
    async (loc: GeoLocation) => {
      setLoading(true);
      setError(null);
      setShowDropdown(false);
      try {
        const bundle = await fetchWeatherForLocation(loc);
        setWeather(bundle);
        saveRecentCity(loc);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Something went wrong fetching weather.");
      } finally {
        setLoading(false);
      }
    },
    [saveRecentCity]
  );

  useEffect(() => {
    try {
      const raw = localStorage.getItem(RECENT_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as GeoLocation[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          setRecentCities(parsed);
          loadByLocation(parsed[0]);
          return;
        }
      }
    } catch {
      // Fallback to default city
    }
    loadByLocation(PRESET_CITIES[0]);
  }, [loadByLocation]);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setSuggestions([]);
      setShowDropdown(false);
      return;
    }

    setLoadingSuggestions(true);
    const timer = setTimeout(async () => {
      try {
        const results = await searchCitySuggestions(trimmed);
        setSuggestions(results);
        setShowDropdown(true);
      } catch {
        setSuggestions([]);
      } finally {
        setLoadingSuggestions(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setShowDropdown(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSelectSuggestion = async (city: GeoLocation) => {
    setQuery("");
    setSuggestions([]);
    setShowDropdown(false);
    await loadByLocation(city);
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    if (suggestions.length > 0) {
      await handleSelectSuggestion(suggestions[0]);
      return;
    }
    setLoading(true);
    setError(null);
    setShowDropdown(false);
    try {
      const found = await searchCity(query);
      await loadByLocation(found);
      setQuery("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not find that location.");
      setLoading(false);
    }
  };

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) {
      setError("Geolocation is not supported by your browser.");
      return;
    }
    setLoading(true);
    setError(null);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const resolvedLoc = await reverseGeocodeCoords(pos.coords.latitude, pos.coords.longitude);
        await loadByLocation(resolvedLoc);
      },
      () => {
        setError("Location permission denied. Please search for your town or city manually.");
        setLoading(false);
      }
    );
  };

  const clearRecent = () => {
    setRecentCities([]);
    try {
      localStorage.removeItem(RECENT_STORAGE_KEY);
    } catch {
      // Ignore
    }
  };

  const conditionMeta = weather ? getWeatherMeta(weather.current.weatherCode) : null;

  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-200 via-lime-100 to-rose-200 text-stone-900">
      {/* Top Navbar */}
      <header className="border-b border-rose-200/80 bg-white/80 backdrop-blur-md sticky top-0 z-20 shadow-sm">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-rose-500 to-pink-500 flex items-center justify-center shadow-sm">
              <CloudSun className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-extrabold tracking-tight text-rose-600">AeroCast</h1>
              <p className="text-xs font-medium text-emerald-700">Fresh & Live Weather Dashboard</p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            {/* Search Box with Live Suggestions */}
            <div ref={searchBoxRef} className="relative flex-1 sm:w-80">
              <form onSubmit={handleSearch} className="relative">
                <Search className="w-4 h-4 text-rose-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={query}
                  onFocus={() => {
                    if (query.trim().length >= 2) setShowDropdown(true);
                  }}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Type any town or city (e.g., Kuniyamuthur)..."
                  className="w-full pl-10 pr-8 py-2 rounded-xl bg-rose-50/80 text-stone-900 border-2 border-rose-200 text-sm font-medium placeholder:text-stone-400 focus:outline-none focus:border-rose-500 focus:bg-white transition"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => {
                      setQuery("");
                      setSuggestions([]);
                      setShowDropdown(false);
                    }}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-rose-600"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </form>

              {showDropdown && (
                <div className="absolute left-0 right-0 mt-2 rounded-2xl bg-white text-stone-900 border-2 border-rose-200 shadow-2xl overflow-hidden z-30">
                  {loadingSuggestions ? (
                    <div className="px-4 py-3 text-xs font-medium text-rose-600">Finding matching places...</div>
                  ) : suggestions.length > 0 ? (
                    <ul className="divide-y divide-rose-100 max-h-64 overflow-y-auto">
                      {suggestions.map((item) => (
                        <li key={`${item.id}-${item.latitude}-${item.longitude}`}>
                          <button
                            type="button"
                            onClick={() => handleSelectSuggestion(item)}
                            className="w-full px-4 py-2.5 text-left hover:bg-rose-50 flex items-center justify-between gap-2 transition"
                          >
                            <div>
                              <p className="text-sm font-bold text-stone-900">{item.name}</p>
                              <p className="text-xs text-stone-600">
                                {item.admin1 ? `${item.admin1}, ` : ""}
                                {item.country}
                              </p>
                            </div>
                            <span className="text-[11px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full shrink-0">
                              {item.latitude.toFixed(2)}°, {item.longitude.toFixed(2)}°
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <div className="px-4 py-3 text-xs text-stone-600">
                      No matching places found. Try checking the spelling.
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* GPS Button */}
            <button
              type="button"
              onClick={handleUseMyLocation}
              title="Detect My Exact Location"
              className="p-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white shadow-sm transition"
            >
              <Navigation className="w-4 h-4" />
            </button>

            {/* Unit Toggle */}
            <div className="flex rounded-xl bg-rose-100 border border-rose-200 p-1">
              <button
                type="button"
                onClick={() => setUnit("C")}
                className={`px-2.5 py-1 rounded-lg text-xs font-extrabold transition ${
                  unit === "C" ? "bg-rose-500 text-white shadow-sm" : "text-rose-700 hover:bg-rose-200/60"
                }`}
              >
                °C
              </button>
              <button
                type="button"
                onClick={() => setUnit("F")}
                className={`px-2.5 py-1 rounded-lg text-xs font-extrabold transition ${
                  unit === "F" ? "bg-rose-500 text-white shadow-sm" : "text-rose-700 hover:bg-rose-200/60"
                }`}
              >
                °F
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Quick Cities & Recent History Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white/80 backdrop-blur-md border border-white rounded-2xl p-3.5 shadow-sm">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-extrabold text-emerald-800 mr-1">Quick Locations:</span>
            {PRESET_CITIES.map((city) => {
              const isActive = weather?.location.name.toLowerCase() === city.name.toLowerCase();
              return (
                <button
                  key={city.id}
                  onClick={() => loadByLocation(city)}
                  className={`px-3 py-1 rounded-full text-xs font-bold transition ${
                    isActive
                      ? "bg-rose-500 text-white shadow-sm"
                      : "bg-emerald-100/80 text-emerald-900 hover:bg-emerald-200"
                  }`}
                >
                  {city.name}
                </button>
              );
            })}
          </div>

          {recentCities.length > 0 && (
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-bold text-rose-600 flex items-center gap-1">
                <Clock className="w-3 h-3" /> Recent:
              </span>
              {recentCities.map((city) => (
                <button
                  key={`${city.name}-${city.latitude}`}
                  onClick={() => loadByLocation(city)}
                  className="text-xs font-bold text-stone-700 hover:text-rose-600 underline decoration-rose-300 underline-offset-4 transition"
                >
                  {city.name}
                </button>
              ))}
              <button
                onClick={clearRecent}
                title="Clear recent history"
                className="text-stone-400 hover:text-rose-600 transition ml-1"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* Error Alert */}
        {error && (
          <div className="flex items-center justify-between gap-3 p-4 rounded-2xl bg-rose-500 text-white text-sm font-semibold shadow-md">
            <div className="flex items-center gap-2.5">
              <AlertCircle className="w-5 h-5 text-yellow-200 shrink-0" />
              <span>{error}</span>
            </div>
            <button
              onClick={() => setError(null)}
              className="text-xs font-bold px-2.5 py-1 rounded-lg bg-white/25 hover:bg-white/35 transition"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Loading Skeleton */}
        {loading && !weather && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 animate-pulse">
            <div className="lg:col-span-2 h-72 rounded-3xl bg-white/70 border border-white" />
            <div className="h-72 rounded-3xl bg-white/70 border border-white" />
          </div>
        )}

        {/* Main Weather Content */}
        {weather && conditionMeta && (
          <>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Hero Current Weather Card */}
              <section className="lg:col-span-2 rounded-3xl bg-gradient-to-br from-rose-500 via-pink-500 to-amber-500 text-white border-2 border-white/70 p-6 sm:p-8 flex flex-col justify-between relative overflow-hidden shadow-xl">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    {/* Clear Location Banner on Top of Weather */}
                    <div className="mb-4">
                      <span className="text-[11px] uppercase tracking-widest text-lime-200 font-extrabold">
                        Current Weather Report For
                      </span>
                      <div className="flex items-center gap-2 mt-1">
                        <MapPin className="w-5 h-5 text-lime-200 shrink-0" />
                        <h2 className="text-2xl sm:text-3xl font-extrabold text-white">
                          {weather.location.name}
                        </h2>
                      </div>
                      <p className="text-xs sm:text-sm font-medium text-white/95 mt-0.5">
                        {weather.location.admin1 ? `${weather.location.admin1} • ` : ""}
                        {weather.location.country} ({weather.location.latitude}°,{" "}
                        {weather.location.longitude}°)
                      </p>
                    </div>

                    <div className="flex items-baseline gap-4">
                      <span className="text-6xl sm:text-7xl font-extrabold tracking-tight text-white">
                        {formatTemp(weather.current.temperature)}
                      </span>
                      <div>
                        <p className="text-lg font-bold text-white">{conditionMeta.label}</p>
                        <p className="text-sm font-medium text-lime-100">
                          Feels like {formatTemp(weather.current.apparentTemperature)}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col items-end gap-3">
                    <div className="p-4 rounded-2xl bg-white shadow-md">
                      <WeatherGlyph code={weather.current.weatherCode} className="w-12 h-12" />
                    </div>
                    <button
                      onClick={() => loadByLocation(weather.location)}
                      disabled={loading}
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-white/95 hover:text-lime-200 transition"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
                      <span>Updated {weather.updatedAt}</span>
                    </button>
                  </div>
                </div>

                {/* 4 Key Atmospheric Metrics */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-8 pt-6 border-t border-white/35">
                  <div className="rounded-2xl bg-white/20 backdrop-blur-sm border border-white/30 p-3.5">
                    <div className="flex items-center gap-2 text-lime-100 text-xs font-bold mb-1">
                      <Droplets className="w-4 h-4 text-lime-200" />
                      <span>Humidity</span>
                    </div>
                    <p className="text-lg font-extrabold text-white">{weather.current.humidity}%</p>
                  </div>

                  <div className="rounded-2xl bg-white/20 backdrop-blur-sm border border-white/30 p-3.5">
                    <div className="flex items-center gap-2 text-lime-100 text-xs font-bold mb-1">
                      <Wind className="w-4 h-4 text-lime-200" />
                      <span>Wind Speed</span>
                    </div>
                    <p className="text-lg font-extrabold text-white">
                      {Math.round(weather.current.windSpeed)} km/h
                    </p>
                  </div>

                  <div className="rounded-2xl bg-white/20 backdrop-blur-sm border border-white/30 p-3.5">
                    <div className="flex items-center gap-2 text-lime-100 text-xs font-bold mb-1">
                      <Sun className="w-4 h-4 text-lime-200" />
                      <span>Max UV Index</span>
                    </div>
                    <p className="text-lg font-extrabold text-white">{weather.current.uvIndex}</p>
                  </div>

                  <div className="rounded-2xl bg-white/20 backdrop-blur-sm border border-white/30 p-3.5">
                    <div className="flex items-center gap-2 text-lime-100 text-xs font-bold mb-1">
                      <Gauge className="w-4 h-4 text-lime-200" />
                      <span>Pressure</span>
                    </div>
                    <p className="text-lg font-extrabold text-white">{weather.current.pressure} hPa</p>
                  </div>
                </div>
              </section>

              {/* 6-Day Forecast Sidebar */}
              <section className="rounded-3xl bg-white/85 backdrop-blur-md border-2 border-white p-6 flex flex-col justify-between shadow-lg">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-sm font-extrabold uppercase tracking-wider text-emerald-800">
                    6-Day Outlook • {weather.location.name}
                  </h3>
                  <Thermometer className="w-4 h-4 text-rose-500" />
                </div>

                <div className="space-y-3">
                  {weather.daily.map((day, index) => {
                    const dayLabel =
                      index === 0
                        ? "Today"
                        : new Date(day.date + "T00:00:00").toLocaleDateString("en-US", {
                            weekday: "short",
                            month: "short",
                            day: "numeric",
                          });
                    return (
                      <div
                        key={day.date}
                        className="flex items-center justify-between py-2 px-3 rounded-xl bg-emerald-50/90 hover:bg-rose-50 border border-emerald-200/70 transition"
                      >
                        <div className="flex items-center gap-3 min-w-[110px]">
                          <WeatherGlyph code={day.weatherCode} className="w-5 h-5 shrink-0" />
                          <span className="text-sm font-bold text-stone-800">{dayLabel}</span>
                        </div>

                        <span className="text-xs font-bold text-emerald-700">
                          {day.precipitationProbMax > 0 ? `${day.precipitationProbMax}% rain` : "Dry"}
                        </span>

                        <div className="flex items-center gap-2 text-sm font-extrabold">
                          <span className="text-rose-600">{formatTemp(day.tempMax)}</span>
                          <span className="text-stone-400">/</span>
                          <span className="text-stone-600">{formatTemp(day.tempMin)}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            </div>

            {/* Hourly Outlook Strip */}
            <section className="rounded-3xl bg-white/85 backdrop-blur-md border-2 border-white p-6 shadow-lg">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-extrabold uppercase tracking-wider text-emerald-800">
                  Next 8 Hours Forecast • {weather.location.name}
                </h3>
                <span className="text-xs font-bold text-rose-600">
                  {weather.location.admin1 ? `${weather.location.admin1}, ` : ""}
                  {weather.location.country}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
                {weather.hourly.map((hour, idx) => {
                  const timeStr = new Date(hour.time).toLocaleTimeString([], {
                    hour: "numeric",
                    minute: "2-digit",
                  });
                  return (
                    <div
                      key={hour.time}
                      className={`rounded-2xl p-4 border-2 flex flex-col items-center text-center gap-2 transition ${
                        idx === 0
                          ? "bg-rose-100/90 border-rose-400 shadow-sm"
                          : "bg-lime-50/90 border-emerald-200/70 hover:bg-rose-50"
                      }`}
                    >
                      <span className="text-xs font-extrabold text-stone-700">
                        {idx === 0 ? "Now" : timeStr}
                      </span>
                      <WeatherGlyph code={hour.weatherCode} className="w-7 h-7 my-1" />
                      <span className="text-lg font-extrabold text-stone-900">
                        {formatTemp(hour.temperature)}
                      </span>
                      <span className="text-[11px] font-bold text-emerald-700">
                        {hour.precipitationProb}% precip
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>
          </>
        )}
      </main>
    </div>
  );
}