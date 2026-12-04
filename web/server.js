const http = require("http");
const fs = require("fs");
const path = require("path");
const {
  createDefaultState,
  getActiveStation,
  getActiveCertificatePair,
  addCertificatePage,
  removeCertificatePage,
  updateCertificate,
  stepStationRotation,
  updateActiveMetrics,
  updateAllStationsMetrics,
  applyStationsEnabled,
  applyVisibleParams,
  scheduleAlignedInterval,
} = require("../shared/constants");

const PORT = Number(process.env.PORT) || 3000;
const ROOT_DIR = path.join(__dirname, "..");
const PUBLIC_DIR = path.join(ROOT_DIR, "public");
const SHARED_DIR = path.join(ROOT_DIR, "shared");
const DATA_DIR = path.join(ROOT_DIR, "data");
const STATE_FILE = path.join(DATA_DIR, "state.json");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
};

function loadSavedState() {
  const fresh = createDefaultState();
  try {
    if (!fs.existsSync(STATE_FILE)) return fresh;
    const saved = JSON.parse(fs.readFileSync(STATE_FILE, "utf8"));
    if (!saved || typeof saved !== "object") return fresh;
    if (Array.isArray(saved.certificates) && saved.certificates.length > 0) {
      fresh.certificates = saved.certificates;
    }
    if (Array.isArray(saved.stations) && saved.stations.length === fresh.stations.length) {
      fresh.stations = saved.stations;
    }
    if (typeof saved.switchIntervalSec === "number") fresh.switchIntervalSec = saved.switchIntervalSec;
    if (typeof saved.brightness === "number") fresh.brightness = saved.brightness;
    if (typeof saved.autoBrightness === "boolean") fresh.autoBrightness = saved.autoBrightness;
    if (saved.logoDataUrl === null || typeof saved.logoDataUrl === "string") {
      fresh.logoDataUrl = saved.logoDataUrl;
    }
    if (typeof saved.activeCertificateId === "string") fresh.activeCertificateId = saved.activeCertificateId;
  } catch (_) {}
  return fresh;
}

function saveStateToDisk() {
  try {
    if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(STATE_FILE, JSON.stringify(state), "utf8");
  } catch (_) {}
}

const state = loadSavedState();
const sseClients = new Set();
let stopRotationTimer = null;

function getClientState() {
  const active = getActiveStation(state);
  const { activeCertificate, activeCalibrationCert } = getActiveCertificatePair(state);
  return {
    ...state,
    displayMode: state.displayMode || "station",
    boardType: (active && active.boardType) || state.boardType || "gas",
    stationLabel: active ? active.label : "TRẠM 1 · NƯỚC THẢI NAM",
    activeCertificate,
    activeCalibrationCert,
  };
}

function restartRotationTimer() {
  if (stopRotationTimer) stopRotationTimer();
  stopRotationTimer = scheduleAlignedInterval(state.switchIntervalSec, () => {
    stepStationRotation(state);
    broadcast("state-update", getClientState());
  });
}

restartRotationTimer();

function broadcast(eventName, data) {
  const payload = `event: ${eventName}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const res of sseClients) {
    res.write(payload);
  }
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on("data", (chunk) => {
      total += chunk.length;
      if (total > 25 * 1024 * 1024) {
        reject(new Error("Payload too large"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      try {
        const text = Buffer.concat(chunks).toString("utf8");
        resolve(text ? JSON.parse(text) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on("error", reject);
  });
}

function sendJson(res, statusCode, data) {
  res.writeHead(statusCode, { "Content-Type": MIME_TYPES[".json"] });
  res.end(JSON.stringify(data));
}

function serveStaticFile(reqPath, res) {
  const cleanPath = decodeURIComponent(reqPath.split("?")[0]);
  let targetFile = null;

  if (cleanPath === "/" || cleanPath === "/index.html") {
    targetFile = path.join(PUBLIC_DIR, "control.html");
  } else if (cleanPath.startsWith("/shared/")) {
    targetFile = path.join(SHARED_DIR, cleanPath.slice("/shared/".length));
  } else {
    targetFile = path.join(PUBLIC_DIR, cleanPath.replace(/^\/+/, ""));
  }

  // Chặn path traversal ra ngoài public/ và shared/
  const normalized = path.normalize(targetFile);
  if (!normalized.startsWith(PUBLIC_DIR) && !normalized.startsWith(SHARED_DIR)) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }

  fs.readFile(normalized, (err, content) => {
    if (err) {
      res.writeHead(404);
      res.end("Not Found");
      return;
    }
    const ext = path.extname(normalized).toLowerCase();
    res.writeHead(200, { "Content-Type": MIME_TYPES[ext] || "application/octet-stream" });
    res.end(content);
  });
}

const server = http.createServer(async (req, res) => {
  const urlPath = req.url.split("?")[0];

  if (req.method === "GET" && urlPath === "/api/state") {
    return sendJson(res, 200, getClientState());
  }

  if (req.method === "GET" && urlPath === "/api/events") {
    res.writeHead(200, {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    });
    res.write(`event: state-update\ndata: ${JSON.stringify(getClientState())}\n\n`);
    sseClients.add(res);
    req.on("close", () => sseClients.delete(res));
    return;
  }

  if (req.method === "POST" && urlPath === "/api/config") {
    try {
      const config = await readJsonBody(req);
      if (typeof config.lockDisplay === "boolean") {
        state.lockDisplay = config.lockDisplay;
      }
      if (config.displayMode === "station" || config.displayMode === "certificate") {
        state.displayMode = config.displayMode;
      }
      if (typeof config.activeCertificateId === "string") {
        state.activeCertificateId = config.activeCertificateId;
      }
      if (config.certificateAdd && config.certificateAdd.stationId) {
        addCertificatePage(state, config.certificateAdd.stationId, config.certificateAdd.page);
      }
      if (typeof config.certificateRemove === "string") {
        removeCertificatePage(state, config.certificateRemove);
      }
      if (config.certificateUpdate) {
        updateCertificate(state, config.certificateUpdate);
      }
      if (config.boardType === "gas" || config.boardType === "water") {
        state.boardType = config.boardType;
      }
      if (typeof config.stageWidth === "number" && config.stageWidth > 0) {
        state.stageWidth = config.stageWidth;
      }
      if (typeof config.stageHeight === "number" && config.stageHeight > 0) {
        state.stageHeight = config.stageHeight;
      }
      if (typeof config.brightness === "number") {
        state.brightness = Math.min(100, Math.max(10, Math.round(config.brightness)));
      }
      if (typeof config.autoBrightness === "boolean") {
        state.autoBrightness = config.autoBrightness;
      }
      if (config.logoDataUrl === null || typeof config.logoDataUrl === "string") {
        state.logoDataUrl = config.logoDataUrl || null;
      }
      if (typeof config.switchIntervalSec === "number" && config.switchIntervalSec >= 1) {
        state.switchIntervalSec = Math.round(config.switchIntervalSec);
        restartRotationTimer();
      }
      if (typeof config.dataQuality === "string") {
        state.dataQuality = config.dataQuality;
      }
      if (typeof config.o2StandardMode === "string") {
        state.o2StandardMode = config.o2StandardMode;
      }
      if (typeof config.avgPeriodLabel === "string") {
        state.avgPeriodLabel = config.avgPeriodLabel;
      }
      if (config.stationsEnabled) {
        applyStationsEnabled(state, config.stationsEnabled);
        restartRotationTimer();
      }
      if (config.visibleParams) {
        applyVisibleParams(state, config.visibleParams);
      }
      if (typeof config.activeStationId === "number") {
        const found = state.stations.find((s) => s.id === config.activeStationId && s.enabled);
        if (found) {
          state.activeStationId = found.id;
          state.metrics = { ...found.metrics };
        }
      }
      saveStateToDisk();
      const nextState = getClientState();
      broadcast("state-update", nextState);
      return sendJson(res, 200, { ok: true, state: nextState });
    } catch (err) {
      return sendJson(res, 400, { error: err.message });
    }
  }

  if (req.method === "POST" && urlPath === "/api/metrics") {
    try {
      const metrics = await readJsonBody(req);
      updateActiveMetrics(state, metrics);
      broadcast("metrics-update", state.metrics);
      broadcast("state-update", getClientState());
      return sendJson(res, 200, { ok: true });
    } catch (err) {
      return sendJson(res, 400, { error: err.message });
    }
  }

  if (req.method === "POST" && urlPath === "/api/metrics-all") {
    try {
      const metricsByStationId = await readJsonBody(req);
      updateAllStationsMetrics(state, metricsByStationId);
      broadcast("metrics-update", state.metrics);
      broadcast("state-update", getClientState());
      return sendJson(res, 200, { ok: true });
    } catch (err) {
      return sendJson(res, 400, { error: err.message });
    }
  }

  if (req.method === "POST" && urlPath === "/api/present") {
    state.isPresenting = true;
    broadcast("state-update", getClientState());
    return sendJson(res, 200, { ok: true });
  }

  if (req.method === "POST" && urlPath === "/api/stop") {
    state.isPresenting = false;
    broadcast("state-update", getClientState());
    return sendJson(res, 200, { ok: true });
  }

  if (req.method === "GET") {
    return serveStaticFile(req.url, res);
  }

  res.writeHead(405);
  res.end("Method Not Allowed");
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`Polytex LED Web Server dang chay:`);
  console.log(`  - Bang dieu khien : http://localhost:${PORT}/`);
  console.log(`  - Man hinh LED    : http://localhost:${PORT}/led.html`);
});
