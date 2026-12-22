const WMO_DESCRIPTIONS = {
  0: "Cerah",
  1: "Cerah berawan",
  2: "Berawan sebagian",
  3: "Mendung",
  45: "Berkabut",
  48: "Kabut es",
  51: "Gerimis ringan",
  53: "Gerimis sedang",
  55: "Gerimis lebat",
  56: "Gerimis beku ringan",
  57: "Gerimis beku lebat",
  61: "Hujan ringan",
  63: "Hujan sedang",
  65: "Hujan lebat",
  66: "Hujan beku ringan",
  67: "Hujan beku lebat",
  71: "Salju ringan",
  73: "Salju sedang",
  75: "Salju lebat",
  77: "Butiran salju",
  80: "Hujan lokal ringan",
  81: "Hujan lokal sedang",
  82: "Hujan lokal deras",
  85: "Hujan salju ringan",
  86: "Hujan salju lebat",
  95: "Badai petir",
  96: "Badai petir dengan hujan es ringan",
  99: "Badai petir dengan hujan es lebat",
}

const COMPASS_LABELS = [
  "Utara",
  "Timur laut",
  "Timur",
  "Tenggara",
  "Selatan",
  "Barat daya",
  "Barat",
  "Barat laut",
];

export function getWeatherDescription(code) {
    return WMO_DESCRIPTIONS[code] ?? "Condition unknown";
}

export function getWindDirectionLabel(degress) {
    if (typeof degress !== "number" || Number.isNaN(degress)) {
        return "-"
    }
    const normalized = ((degress % 360) + 360) % 360;
    const index = Math.round(normalized / 45 ) % 8;
    return COMPASS_LABELS[index];
}

export function getUvCategory(uvIndex) {
    if (typeof uvIndex !== "number" || Number.isNaN(uvIndex)) {
        return "-"
    }
  if (uvIndex < 3) return "Rendah";
  if (uvIndex < 6) return "Sedang";
  if (uvIndex < 8) return "Tinggi";
  if (uvIndex < 11) return "Sangat tinggi";
  return "Ekstrem";
}