export interface GeoLocation {
  id: string | number;
  name: string;
  country: string;
  admin1?: string;
  latitude: number;
  longitude: number;
}

export interface CurrentWeather {
  temperature: number;
  apparentTemperature: number;
  humidity: number;
  windSpeed: number;
  weatherCode: number;
  isDay: boolean;
  uvIndex: number;
  pressure: number;
}

export interface HourlyForecastItem {
  time: string;
  temperature: number;
  weatherCode: number;
  precipitationProb: number;
}

export interface DailyForecastItem {
  date: string;
  weatherCode: number;
  tempMax: number;
  tempMin: number;
  precipitationProbMax: number;
}

export interface WeatherBundle {
  location: GeoLocation;
  current: CurrentWeather;
  hourly: HourlyForecastItem[];
  daily: DailyForecastItem[];
  updatedAt: string;
}

export function getWeatherMeta(code: number): {
  label: string;
  category:
    | "clear"
    | "partly-cloudy"
    | "cloudy"
    | "fog"
    | "drizzle"
    | "rain"
    | "snow"
    | "thunder";
} {
  if (code === 0) return { label: "Clear Sky", category: "clear" };
  if (code === 1 || code === 2) return { label: "Partly Cloudy", category: "partly-cloudy" };
  if (code === 3) return { label: "Overcast", category: "cloudy" };
  if (code === 45 || code === 48) return { label: "Foggy", category: "fog" };
  if (code >= 51 && code <= 57) return { label: "Light Drizzle", category: "drizzle" };
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) {
    return { label: "Rain Showers", category: "rain" };
  }
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) {
    return { label: "Snowfall", category: "snow" };
  }
  if (code >= 95 && code <= 99) return { label: "Thunderstorm", category: "thunder" };
  return { label: "Cloudy", category: "cloudy" };
}

async function searchNominatimFallback(trimmed: string): Promise<GeoLocation[]> {
  try {
    const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(
      trimmed
    )}&format=json&addressdetails=1&limit=6`;
    const res = await fetch(url, { headers: { "Accept-Language": "en" } });
    if (!res.ok) return [];
    const data = await res.json();
    if (!Array.isArray(data)) return [];

    return data.map(
      (item: {
        place_id: number;
        name?: string;
        display_name: string;
        lat: string;
        lon: string;
        address?: {
          suburb?: string;
          town?: string;
          village?: string;
          city?: string;
          state_district?: string;
          state?: string;
          country?: string;
        };
      }) => {
        const addr = item.address || {};
        const primaryName =
          item.name ||
          addr.suburb ||
          addr.town ||
          addr.village ||
          addr.city ||
          item.display_name.split(",")[0];
        const region = [addr.city || addr.state_district, addr.state]
          .filter((v, idx, arr) => v && v !== primaryName && arr.indexOf(v) === idx)
          .join(", ");

        return {
          id: `nom-${item.place_id}`,
          name: primaryName,
          admin1: region || undefined,
          country: addr.country || "Earth",
          latitude: Number(parseFloat(item.lat).toFixed(4)),
          longitude: Number(parseFloat(item.lon).toFixed(4)),
        };
      }
    );
  } catch {
    return [];
  }
}

export async function searchCitySuggestions(query: string): Promise<GeoLocation[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];

  let results: GeoLocation[] = [];

  try {
    const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
      trimmed
    )}&count=6&language=en&format=json`;
    const res = await fetch(geoUrl);
    if (res.ok) {
      const data = await res.json();
      if (data.results && Array.isArray(data.results)) {
        results = data.results.map(
          (item: {
            id: number;
            name: string;
            country: string;
            admin1?: string;
            latitude: number;
            longitude: number;
          }) => ({
            id: item.id,
            name: item.name,
            country: item.country,
            admin1: item.admin1,
            latitude: Number(item.latitude.toFixed(4)),
            longitude: Number(item.longitude.toFixed(4)),
          })
        );
      }
    }
  } catch {
    // Fallback below
  }

  if (results.length === 0) {
    results = await searchNominatimFallback(trimmed);
  }

  return results;
}

export async function searchCity(query: string): Promise<GeoLocation> {
  const trimmed = query.trim();
  if (!trimmed) {
    throw new Error("Please enter a city or town name.");
  }

  const matches = await searchCitySuggestions(trimmed);
  if (matches.length === 0) {
    throw new Error(`No location found matching "${trimmed}". Try a nearby town or city.`);
  }

  return matches[0];
}

export async function reverseGeocodeCoords(lat: number, lon: number): Promise<GeoLocation> {
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lon}&format=json&addressdetails=1`;
    const res = await fetch(url, { headers: { "Accept-Language": "en" } });
    if (res.ok) {
      const data = await res.json();
      const addr = data.address || {};
      const name =
        addr.suburb ||
        addr.town ||
        addr.village ||
        addr.city ||
        addr.county ||
        "Current Location";
      const admin1 = [addr.city, addr.state]
        .filter((v, idx, arr) => v && v !== name && arr.indexOf(v) === idx)
        .join(", ");
      return {
        id: `gps-${lat}-${lon}`,
        name,
        admin1: admin1 || undefined,
        country: addr.country || "India",
        latitude: Number(lat.toFixed(4)),
        longitude: Number(lon.toFixed(4)),
      };
    }
  } catch {
    // Fallback below
  }

  return {
    id: `gps-${lat}-${lon}`,
    name: "Current Location",
    country: "GPS Coordinates",
    latitude: Number(lat.toFixed(4)),
    longitude: Number(lon.toFixed(4)),
  };
}

export async function fetchWeatherForLocation(location: GeoLocation): Promise<WeatherBundle> {
  const params = new URLSearchParams({
    latitude: location.latitude.toString(),
    longitude: location.longitude.toString(),
    current:
      "temperature_2m,relative_humidity_2m,apparent_temperature,is_day,weather_code,surface_pressure,wind_speed_10m",
    hourly: "temperature_2m,weather_code,precipitation_probability",
    daily: "weather_code,temperature_2m_max,temperature_2m_min,uv_index_max,precipitation_probability_max",
    timezone: "auto",
    forecast_days: "6",
  });

  const res = await fetch(`https://api.open-meteo.com/v1/forecast?${params.toString()}`);
  if (!res.ok) {
    throw new Error("Failed to fetch weather forecast.");
  }

  const data = await res.json();

  const hourly: HourlyForecastItem[] = data.hourly.time.slice(0, 8).map((time: string, idx: number) => ({
    time,
    temperature: data.hourly.temperature_2m[idx],
    weatherCode: data.hourly.weather_code[idx],
    precipitationProb: data.hourly.precipitation_probability[idx] ?? 0,
  }));

  const daily: DailyForecastItem[] = data.daily.time.slice(0, 6).map((date: string, idx: number) => ({
    date,
    weatherCode: data.daily.weather_code[idx],
    tempMax: data.daily.temperature_2m_max[idx],
    tempMin: data.daily.temperature_2m_min[idx],
    precipitationProbMax: data.daily.precipitation_probability_max[idx] ?? 0,
  }));

  return {
    location,
    current: {
      temperature: data.current.temperature_2m,
      apparentTemperature: data.current.apparent_temperature,
      humidity: data.current.relative_humidity_2m,
      windSpeed: data.current.wind_speed_10m,
      weatherCode: data.current.weather_code,
      isDay: Boolean(data.current.is_day),
      uvIndex: data.daily.uv_index_max?.[0] ?? 0,
      pressure: Math.round(data.current.surface_pressure),
    },
    hourly,
    daily,
    updatedAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
  };
}