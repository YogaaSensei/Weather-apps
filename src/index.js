import "./styles/tokens.css";
import "./styles/main.css";

import {
  searchCities,
  fetchWeather,
  getCurrentPositionAsync,
} from "./js/api.js";
import {
  getElements,
  showViewState,
  showError,
  setSearchHint,
  renderSuggestions,
  clearSuggestions,
  renderWeather,
  renderLogs,
  updateUnitButtons,
} from "./js/ui.js";
import { clearRequestLogs, subscribeRequestLogs } from "./js/log.js";

const els = getElements();

let currentUnit = "c";
let lastWeatherPayload = null;
let lastAction = null;

let suggestions = [];
let activeSuggestionIndex = -1;
let searchAbortController = null;
let weatherAbortController = null;
let debounceTimer = null;

function cancelActiveSearch() {
  clearTimeout(debounceTimer);
  if (searchAbortController) {
    searchAbortController.abort();
    searchAbortController = null;
  }
}

function cancelActiveWeather() {
  if (weatherAbortController) {
    weatherAbortController.abort();
    weatherAbortController = null;
  }
}

function resetSuggestions() {
  suggestions = [];
  activeSuggestionIndex = -1;
  clearSuggestions(els);
}

async function loadWeatherForLocation(location) {
  cancelActiveSearch();
  cancelActiveWeather();
  resetSuggestions();

  lastAction = { type: "location", location };
  weatherAbortController = new AbortController();
  const { signal } = weatherAbortController;

  setSearchHint(els, "");
  showViewState(els, "loading");

  try {
    const payload = await fetchWeather(location, { signal });
    lastWeatherPayload = payload;
    renderWeather(els, payload, currentUnit);
  } catch (error) {
    if (error?.isCanceled) {
      return;
    }
    showError(els, "Data cuaca gagal dimuat", error.message);
  } finally {
    if (weatherAbortController?.signal === signal) {
      weatherAbortController = null;
    }
  }
}

async function handleCitySearchInput() {
  const query = els.cityInput.value.trim();

  if (query.length < 2) {
    cancelActiveSearch();
    resetSuggestions();
    setSearchHint(els, "");
    return;
  }

  cancelActiveSearch();
  searchAbortController = new AbortController();
  const { signal } = searchAbortController;

  setSearchHint(els, "Mencari saran kota...");

  try {
    const results = await searchCities(query, { signal });
    suggestions = results;
    activeSuggestionIndex = -1;

    if (!results.length) {
      clearSuggestions(els);
      setSearchHint(els, `Kota "${query}" tidak ditemukan.`);
      return;
    }

    setSearchHint(els, "");
    renderSuggestions(els, suggestions, activeSuggestionIndex, selectCity);
  } catch (error) {
    if (error?.isCanceled) {
      return;
    }
    resetSuggestions();
    setSearchHint(els, error.message, true);
  } finally {
    if (searchAbortController?.signal === signal) {
      searchAbortController = null;
    }
  }
}

function selectCity(city) {
  els.cityInput.value = city.name;
  loadWeatherForLocation(city);
}

async function handleSearchSubmit(event) {
  event.preventDefault();
  const query = els.cityInput.value.trim();

  if (query.length < 2) {
    setSearchHint(els, "Masukkan minimal dua huruf nama kota.", true);
    els.cityInput.focus();
    return;
  }

  if (activeSuggestionIndex >= 0 && suggestions[activeSuggestionIndex]) {
    selectCity(suggestions[activeSuggestionIndex]);
    return;
  }

  cancelActiveSearch();
  searchAbortController = new AbortController();
  const { signal } = searchAbortController;

  lastAction = { type: "search", query };
  setSearchHint(els, "");
  showViewState(els, "loading");

  try {
    const results = await searchCities(query, { signal });
    if (!results.length) {
      showError(
        els,
        "Kota tidak ditemukan",
        `Tidak ada hasil yang cocok untuk pencarian "${query}".`,
      );
      return;
    }
    selectCity(results[0]);
  } catch (error) {
    if (error?.isCanceled) {
      return;
    }
    showError(els, "Pencarian kota gagal", error.message);
  } finally {
    if (searchAbortController?.signal === signal) {
      searchAbortController = null;
    }
  }
}

async function handleGeolocationClick() {
  cancelActiveSearch();
  cancelActiveWeather();
  resetSuggestions();

  lastAction = { type: "geolocation" };
  setSearchHint(els, "");
  showViewState(els, "loading");

  try {
    const position = await getCurrentPositionAsync();
    const { latitude, longitude } = position.coords;

    const currentLocation = {
      name: "Lokasi perangkat",
      admin1: "",
      country: "Koordinat GPS",
      latitude,
      longitude,
    };

    weatherAbortController = new AbortController();
    const { signal } = weatherAbortController;
    const payload = await fetchWeather(currentLocation, { signal });

    lastWeatherPayload = payload;
    els.cityInput.value = "";
    renderWeather(els, payload, currentUnit);
  } catch (error) {
    if (error?.isCanceled) {
      return;
    }
    showError(els, "Lokasi gagal diakses", error.message);
  } finally {
    weatherAbortController = null;
  }
}

function handleUnitChange(unit) {
  if (unit === currentUnit) return;
  currentUnit = unit;
  updateUnitButtons(els, currentUnit);

  if (lastWeatherPayload) {
    renderWeather(els, lastWeatherPayload, currentUnit);
  }
}

function handleInputKeydown(event) {
  if (els.cityListbox.hidden || !suggestions.length) {
    return;
  }

  if (event.key === "ArrowDown") {
    event.preventDefault();
    activeSuggestionIndex = (activeSuggestionIndex + 1) % suggestions.length;
    renderSuggestions(els, suggestions, activeSuggestionIndex, selectCity);
  } else if (event.key === "ArrowUp") {
    event.preventDefault();
    activeSuggestionIndex =
      activeSuggestionIndex <= 0
        ? suggestions.length - 1
        : activeSuggestionIndex - 1;
    renderSuggestions(els, suggestions, activeSuggestionIndex, selectCity);
  } else if (event.key === "Escape") {
    resetSuggestions();
  }
}

function handleRetry() {
  if (!lastAction) return;

  if (lastAction.type === "location") {
    loadWeatherForLocation(lastAction.location);
  } else if (lastAction.type === "geolocation") {
    handleGeolocationClick();
  } else if (lastAction.type === "search") {
    els.cityInput.value = lastAction.query;
    els.searchForm.requestSubmit();
  }
}

function init() {
  subscribeRequestLogs((logs) => renderLogs(els, logs));

  els.cityInput.addEventListener("input", () => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(handleCitySearchInput, 300);
  });

  els.cityInput.addEventListener("keydown", handleInputKeydown);
  els.searchForm.addEventListener("submit", handleSearchSubmit);
  els.geoBtn.addEventListener("click", handleGeolocationClick);
  els.retryBtn.addEventListener("click", handleRetry);
  els.unitC.addEventListener("click", () => handleUnitChange("c"));
  els.unitF.addEventListener("click", () => handleUnitChange("f"));
  els.clearLogBtn.addEventListener("click", clearRequestLogs);

  document.addEventListener("click", (event) => {
    if (!event.target.closest(".combobox-wrap")) {
      resetSuggestions();
    }
  });
}

init();
