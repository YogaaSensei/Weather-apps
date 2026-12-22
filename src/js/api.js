import { recordRequestLog } from "./log.js";

const GEOCODING_ENDPOINT = "https://geocoding-api.open-meteo.com/v1/search";
const FORECAST_ENDPOINT = "https://api.open-meteo.com/v1/forecast";
const DEFAULT_TIMEOUT_MS = 10000;

export async function fetchJsonWithTimeout(
    url, { source = "API", signal, timeoutMs = DEFAULT_TIMEOUT_MS } = {}
) {
    if (signal?.aborted) {
        const canceledError = new DOMException("Request Cancelled.", "AbortError");
        canceledError.isCanceled = true;
        throw canceledError;
    }

    const controller = new AbortController();
    let didTimeout = false

    const onExternalAbort = () => controller.abort();
    signal?.addEventListener("abort", onExternalAbort, { once: true });

    const timeoutId =setTimeout(() => {
        didTimeout = true;
        controller.abort();
    }, timeoutMs);

    const startTime = performance.now();

    try{
        const response = await fetch(url, { signal: controller.signal });
        const durationMs = Math.round(performance.now() - startTime);

        // fetch tidak melempar error pada status HTTP 4xx atau 5xx
        if (!response.ok) {
            recordRequestLog({
                source,
                statusText: `HTTP ${response.status}`,
                statusKind: "Error",
                durationMs,
                detail: response.statusText || "Server respons failed",
            });
            const httpError = new Error(`Return server status HTTP ${response.status}.`);
            httpError.isLogged = true;
            throw httpError;
        }

        const data = await response.json();
        recordRequestLog({
            source,
            statusText: `HTTP ${response.status}`,
            statusKind: "ok",
            durationMs,
            detail: "data received",
        });

        return data;
    } catch (error) {
        if (error.isLogged) {
            throw error;
        }
        const durationMs = Math.round(performance.now() - startTime);
        
        if (error?.name === "AbortError" && didTimeout) {
      recordRequestLog({
        source,
        statusText: "Waktu habis",
        statusKind: "timeout",
        durationMs,
        detail: `Melebihi ${timeoutMs / 1000} detik`,
      });
      throw new Error(
        `Permintaan ke ${source} melewati batas waktu ${timeoutMs / 1000} detik.`
      );
    }

    if (error?.name === "AbortError") {
      recordRequestLog({
        source,
        statusText: "Dibatalkan",
        statusKind: "aborted",
        durationMs,
        detail: "Digantikan permintaan baru",
      });
      error.isCanceled = true;
      throw error;
    }

    if (error instanceof SyntaxError) {
      recordRequestLog({
        source,
        statusText: "Format salah",
        statusKind: "error",
        durationMs,
        detail: "Respons JSON tidak valid",
      });
      throw new Error("Format data dari server tidak dapat dibaca.");
    }

    recordRequestLog({
      source,
      statusText: "Gagal",
      statusKind: "error",
      durationMs,
      detail: error?.message || "Gangguan jaringan",
    });
    throw new Error("Tidak dapat terhubung ke server. Periksa koneksi internet Anda.");
    } finally {
        clearTimeout(timeoutId);
        signal?.removeEventListener("abort", onExternalAbort);
    }
}

export async function searchCities(query, { signal } = {}) {
  const cleaned = query.trim();
  if (cleaned.length < 2) {
    return [];
  }

const params = new URLSearchParams({
    name: cleaned,
    count: "6",
    language: "id",
    format: "json",
  });

const data = await fetchJsonWithTimeout(`${GEOCODING_ENDPOINT}?${params.toString()}`, {
    source: "Geocoding",
    signal,
  });

return Array.isArray(data.results) ? data.results : [];
}

export async function fetchWeather(location, { signal } = {}) {
  const params = new URLSearchParams({
    latitude: String(location.latitude),
    longitude: String(location.longitude),
    current: [
      "temperature_2m",
      "relative_humidity_2m",
      "apparent_temperature",
      "precipitation",
      "weather_code",
      "surface_pressure",
      "wind_speed_10m",
      "wind_direction_10m",
      "is_day",
    ].join(","),
    hourly: [
      "temperature_2m",
      "relative_humidity_2m",
      "precipitation_probability",
      "weather_code",
      "wind_speed_10m",
    ].join(","),
    daily: [
      "weather_code",
      "temperature_2m_max",
      "temperature_2m_min",
      "sunrise",
      "sunset",
      "precipitation_probability_max",
      "uv_index_max",
      "wind_speed_10m_max",
    ].join(","),
    timezone: "auto",
    forecast_days: "7",
  });

  const data = await fetchJsonWithTimeout(`${FORECAST_ENDPOINT}?${params.toString()}`, {
    source: "Forecast",
    signal,
  });

  if (!data.current || !data.hourly || !data.daily) {
    throw new Error("Data prakiraan dari server tidak lengkap.");
  }

return {
    location,
    data,
    fetchedAt: new Date(),
  };
}

export function getCurrentPositionAsync(options = {}) {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error("Peramban ini tidak mendukung fitur Geolocation."));
      return;
    }

    const startTime = performance.now();

    navigator.geolocation.getCurrentPosition(
      (position) => {
        recordRequestLog({
          source: "Geolocation",
          statusText: "Diizinkan",
          statusKind: "ok",
          durationMs: Math.round(performance.now() - startTime),
          detail: `${position.coords.latitude.toFixed(2)}, ${position.coords.longitude.toFixed(2)}`,
        });
        resolve(position);
    },
    (geoError) => {
        let message = "Gagal mendapatkan lokasi perangkat.";
        if (geoError.code === geoError.PERMISSION_DENIED) {
          message = "Akses lokasi ditolak. Izinkan lokasi atau cari kota secara manual.";
        } else if (geoError.code === geoError.POSITION_UNAVAILABLE) {
          message = "Informasi lokasi perangkat sedang tidak tersedia.";
        } else if (geoError.code === geoError.TIMEOUT) {
          message = "Pencarian koordinat lokasi melewati batas waktu.";
        }
    recordRequestLog({
          source: "Geolocation",
          statusText: "Gagal",
          statusKind: geoError.code === geoError.TIMEOUT ? "timeout" : "error",
          durationMs: Math.round(performance.now() - startTime),
          detail: message,
        });
        reject(new Error(message));
      },
      {
        enableHighAccuracy: false,
        timeout: 10000,
        maximumAge: 300000,
        ...options,
      }
    );
});
}