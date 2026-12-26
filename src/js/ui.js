import {
  getWeatherDescription,
  getWindDirectionLabel,
  getUvCategory,
} from "./weatherCodes.js";

const DAY_FORMATTER = new Intl.DateTimeFormat("id-ID", {
  weekday: "short",
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});

export function getElements() {
  return {
    searchForm: document.getElementById("search-form"),
    cityInput: document.getElementById("city-input"),
    cityListbox: document.getElementById("city-listbox"),
    searchBtn: document.getElementById("search-btn"),
    geoBtn: document.getElementById("geo-btn"),
    searchHint: document.getElementById("search-hint"),
    unitC: document.getElementById("unit-c"),
    unitF: document.getElementById("unit-f"),
    stateEmpty: document.getElementById("state-empty"),
    stateLoading: document.getElementById("state-loading"),
    stateError: document.getElementById("state-error"),
    stateFull: document.getElementById("state-full"),
    errorTitle: document.getElementById("error-title"),
    errorMessage: document.getElementById("error-message"),
    retryBtn: document.getElementById("retry-btn"),
    currentCity: document.getElementById("current-city"),
    currentMeta: document.getElementById("current-meta"),
    currentTemp: document.getElementById("current-temp"),
    currentCondition: document.getElementById("current-condition"),
    currentFeels: document.getElementById("current-feels"),
    currentRange: document.getElementById("current-range"),
    currentUpdated: document.getElementById("current-updated"),
    telemetryGrid: document.getElementById("telemetry-grid"),
    hourlyBody: document.getElementById("hourly-body"),
    dailyBody: document.getElementById("daily-body"),
    logCount: document.getElementById("log-count"),
    clearLogBtn: document.getElementById("clear-log-btn"),
    logBody: document.getElementById("log-body"),
    logEmpty: document.getElementById("log-empty"),
  };
}

function normalizeZero(value) {
  return value === 0 ? 0 : value;
}

function formatTemp(celsius, unit) {
  if (typeof celsius !== "number" || Number.isNaN(celsius)) return "-";
  const value = unit === "f" ? (celsius * 9) / 5 + 32 : celsius;
  const rounded = normalizeZero(Math.round(value));
  return `${rounded}°${unit.toUpperCase()}`;
}

function formatWind(kmh, unit) {
  if (typeof kmh !== "number" || Number.isNaN(kmh)) return "-";
  if (unit === "f") {
    return `${Math.round(kmh * 0.621371)} mph`;
  }
  return `${Math.round(kmh)} km/jam`;
}

function formatTimeFromIso(isoString) {
  if (typeof isoString !== "string" || !isoString.includes("T")) return "—";
  return isoString.split("T")[1].slice(0, 5);
}

function formatDateFromIso(dateString, index) {
  if (index === 0) return "Hari ini";
  if (typeof dateString !== "string") return "—";
  const [year, month, day] = dateString.split("-").map(Number);
  const utcDate = new Date(Date.UTC(year, month - 1, day));
  return DAY_FORMATTER.format(utcDate);
}

function formatCoordinates(lat, lon) {
  const latLabel = `${Math.abs(lat).toFixed(2)}° ${lat >= 0 ? "LU" : "LS"}`;
  const lonLabel = `${Math.abs(lon).toFixed(2)}° ${lon >= 0 ? "BT" : "BB"}`;
  return `${latLabel}, ${lonLabel}`;
}

function getHourlyStartIndex(hourlyTimes, currentTimeIso) {
  if (!Array.isArray(hourlyTimes) || hourlyTimes.length === 0) return 0;
  if (typeof currentTimeIso !== "string") return 0;
  const targetHour = `${currentTimeIso.slice(0, 13)}:00`;
  const matchIndex = hourlyTimes.findIndex((time) => time >= targetHour);
  return matchIndex >= 0 ? matchIndex : 0;
}

function createCell(text, className = "") {
  const td = document.createElement("td");
  if (className) td.className = className;
  td.textContent = text;
  return td;
}

export function showViewState(els, stateName) {
  els.stateEmpty.hidden = stateName !== "empty";
  els.stateLoading.hidden = stateName !== "loading";
  els.stateError.hidden = stateName !== "error";
  els.stateFull.hidden = stateName !== "full";

  const isBusy = stateName === "loading";
  els.searchBtn.disable = isBusy;
  els.geoBtn.disable = isBusy;
}

export function showError(els, title, message) {
  els.errorTitle.textContent = title;
  els.errorMessage.textContent = message;
  showViewState(els, "error");
}

export function setSearchHint(els, message, isError = false) {
  els.searchHint.textContent = message;
  els.searchHint.classList.toggle("is-error", isError);
}

export function updateUnitButtons(els, unit) {
  els.unitC.setAttribute("aria-pressed", String(unit === "c"));
  els.unitF.setAttribute("aria-pressed", String(unit === "f"));
}

export function clearSuggestions(els) {
  els.cityListbox.replaceChildren();
  els.cityListbox.hidden = true;
  els.cityInput.setAttribute("aria-expanded", "false");
  els.cityInput.removeAttribute("aria-activedescendant");
}

export function renderSuggestions(els, cities, activeIndex, onSelect) {
  els.cityListbox.replaceChildren();

  if (!cities.length) {
    clearSuggestions(els);
    return;
  }

  cities.forEach((city, index) => {
    const li = document.createElement("li");
    li.id = `city-option-${index}`;
    li.className = "suggestion-item";
    li.setAttribute("role", "option");
    li.setAttribute("aria-selected", String(index === activeIndex));

    const nameSpan = document.createElement("span");
    nameSpan.className = "suggestion-name";
    nameSpan.textContent = city.name;

    const regionParts = [city.admin1, city.country].filter(Boolean);
    const regionSpan = document.createElement("span");
    regionSpan.className = "suggestion-region";
    regionSpan.textContent = regionParts.join(", ");

    li.append(nameSpan, regionSpan);

    li.addEventListener("mousedown", (event) => {
      event.preventDefault();
      onSelect(city);
    });

    els.cityListbox.appendChild(li);
  });

  els.cityListbox.hidden = false;
  els.cityInput.setAttribute("aria-expanded", "true");

  if (activeIndex >= 0 && activeIndex < cities.length) {
    els.cityInput.setAttribute(
      "aria-activedescendant",
      `city-option-${activeIndex}`,
    );
  } else {
    els.cityInput.removeAttribute("aria-activedescendant");
  }
}

export function renderWeather(els, payload, unit) {
  const { location, data } = payload;
  const { current, hourly, daily, timezone } = data;

  const regionParts = [location.admin1, location.country].filter(Boolean);
  const metaParts = [
    regionParts.join(", "),
    formatCoordinates(location.latitude, location.longitude),
    timezone,
  ].filter(Boolean);

  els.currentCity.textContent = location.name;
  els.currentMeta.textContent = metaParts.join(" — ");
  els.currentUpdated.textContent = `Waktu setempat ${formatTimeFromIso(current.time)}`;
  els.currentTemp.textContent = formatTemp(current.temperature_2m, unit);
  els.currentCondition.textContent = getWeatherDescription(
    current.weather_code,
  );
  els.currentFeels.textContent = `Terasa seperti ${formatTemp(
    current.apparent_temperature,
    unit,
  )}`;

  const todayMin = daily.temperature_2m_min?.[0];
  const todayMax = daily.temperature_2m_max?.[0];
  els.currentRange.textContent = `Min ${formatTemp(todayMin, unit)}, maks ${formatTemp(
    todayMax,
    unit,
  )}`;

  const uvToday = daily.uv_index_max?.[0];
  const telemetryItems = [
    { label: "Kelembapan", value: `${current.relative_humidity_2m}%` },
    {
      label: "Kecepatan angin",
      value: formatWind(current.wind_speed_10m, unit),
    },
    {
      label: "Arah angin",
      value: getWindDirectionLabel(current.wind_direction_10m),
    },
    {
      label: "Tekanan udara",
      value: `${Math.round(current.surface_pressure)} hPa`,
    },
    { label: "Curah hujan", value: `${current.precipitation ?? 0} mm` },
    {
      label: "Indeks UV maks",
      value:
        typeof uvToday === "number"
          ? `${uvToday.toFixed(1)} (${getUvCategory(uvToday)})`
          : "—",
    },
  ];

  const telemetryFragment = document.createDocumentFragment();
  telemetryItems.forEach((item) => {
    const group = document.createElement("div");
    group.className = "telemetry-item";

    const dt = document.createElement("dt");
    dt.textContent = item.label;

    const dd = document.createElement("dd");
    dd.textContent = item.value;

    group.append(dt, dd);
    telemetryFragment.appendChild(group);
  });
  els.telemetryGrid.replaceChildren(telemetryFragment);

  const startIndex = getHourlyStartIndex(hourly.time, current.time);
  const hourlySliceEnd = Math.min(startIndex + 24, hourly.time.length);
  const hourlyFragment = document.createDocumentFragment();

  for (let i = startIndex; i < hourlySliceEnd; i++) {
    const row = document.createElement("tr");
    const rainProb = hourly.precipitation_probability?.[i];
    const humidity = hourly.relative_humidity_2m?.[i];

    row.append(
      createCell(
        i === startIndex ? "Sekarang" : formatTimeFromIso(hourly.time[i]),
      ),
      createCell(getWeatherDescription(hourly.weather_code[i])),
      createCell(formatTemp(hourly.temperature_2m[i], unit), "num-col"),
      createCell(
        typeof rainProb === "number" ? `${rainProb}%` : "—",
        "num-col",
      ),
      createCell(
        typeof humidity === "number" ? `${humidity}%` : "—",
        "num-col",
      ),
      createCell(formatWind(hourly.wind_speed_10m[i], unit), "num-col"),
    );
    hourlyFragment.appendChild(row);
  }
  els.hourlyBody.replaceChildren(hourlyFragment);

  const dailyFragment = document.createDocumentFragment();
  for (let i = 0; i < daily.time.length; i++) {
    const row = document.createElement("tr");
    const rainMax = daily.precipitation_probability_max?.[i];

    row.append(
      createCell(formatDateFromIso(daily.time[i], i)),
      createCell(getWeatherDescription(daily.weather_code[i])),
      createCell(typeof rainMax === "number" ? `${rainMax}%` : "—", "num-col"),
      createCell(formatTemp(daily.temperature_2m_min[i], unit), "num-col"),
      createCell(formatTemp(daily.temperature_2m_max[i], unit), "num-col"),
      createCell(formatTimeFromIso(daily.sunrise[i]), "num-col"),
      createCell(formatTimeFromIso(daily.sunset[i]), "num-col"),
    );
    dailyFragment.appendChild(row);
  }
  els.dailyBody.replaceChildren(dailyFragment);

  showViewState(els, "full");
}

export function renderLogs(els, logs) {
  els.logCount.textContent = `${logs.length} entri`;

  if (!logs.length) {
    const emptyRow = document.createElement("tr");
    emptyRow.id = "log-empty";
    const emptyCell = createCell(
      "Belum ada permintaan tercatat.",
      "log-empty-cell",
    );
    emptyCell.colSpan = 5;
    emptyRow.appendChild(emptyCell);
    els.logBody.replaceChildren(emptyRow);
    return;
  }

  const fragment = document.createDocumentFragment();
  logs.forEach((entry) => {
    const row = document.createElement("tr");
    const statusClass = `log-status-${entry.statusKind}`;

    row.append(
      createCell(entry.timestamp),
      createCell(entry.source),
      createCell(entry.statusText, statusClass),
      createCell(`${entry.durationMs} ms`, "num-col"),
      createCell(entry.detail),
    );
    fragment.appendChild(row);
  });

  els.logBody.replaceChildren(fragment);
}
