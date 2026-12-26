const MAX_ENTRIES = 40;
let entries = [];
let nextId = 1;
const listeners = new Set();

function notifyListeners() {
  const snapshot = [...entries];
  listeners.forEach((listener) => listener(snapshot));
}

export function recordRequestLog({
  source,
  statusText,
  statusKind = "ok",
  durationMs = 0,
  detail = "",
}) {
  const now = new Date();
  const timestamp = now.toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });

  entries.unshift({
    id: nextId++,
    timestamp,
    source,
    statusText,
    statusKind,
    durationMs,
    detail,
  });

  if (entries.length > MAX_ENTRIES) {
    entries = entries.slice(0, MAX_ENTRIES);
  }

  notifyListeners();
}

export function getRequestLogs() {
  return [...entries];
}

export function clearRequestLogs() {
  entries = [];
  notifyListeners();
}

export function subscribeRequestLogs(listener) {
  listeners.add(listener);
  listener([...entries]);
  return () => listeners.delete(listener);
}
