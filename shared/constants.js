(function (root) {
  const PANEL_MM = { w: 4800, h: 2880 };

  const DISPLAY_PROFILE = {
    model: "Leyard P3.076 Outdoor",
    module: "LVS0307",
    controller: "NovaStar TB50",
    diagonalInch: 220,
    physicalMm: "4800 × 2880 mm",
    resolutionPx: "1560 × 936 px",
    brightnessNits: 5000,
    refreshRateHz: 7680,
    installation: "Outdoor, kết cấu 2 trụ thép",
  };

  const MODULE_PRESETS = [
    { id: "P3.076", label: "Leyard P3.076 (LVS0307)", mmW: 320, mmH: 160, pxW: 104, pxH: 52 },
    { id: "P1.86", mmW: 320, mmH: 160, pxW: 172, pxH: 86 },
    { id: "P2", mmW: 320, mmH: 160, pxW: 160, pxH: 80 },
    { id: "P2.5", mmW: 320, mmH: 160, pxW: 128, pxH: 64 },
    { id: "P3", mmW: 192, mmH: 192, pxW: 64, pxH: 64 },
    { id: "P4", mmW: 320, mmH: 160, pxW: 80, pxH: 40 },
    { id: "P5", mmW: 320, mmH: 160, pxW: 64, pxH: 32 },
    { id: "P6", mmW: 192, mmH: 192, pxW: 32, pxH: 32 },
    { id: "P8", mmW: 320, mmH: 160, pxW: 40, pxH: 20 },
    { id: "P10", mmW: 320, mmH: 160, pxW: 32, pxH: 16 },
  ].map((m) => {
    const cols = Math.round(PANEL_MM.w / m.mmW);
    const rows = Math.round(PANEL_MM.h / m.mmH);
    return { ...m, cols, rows, width: cols * m.pxW, height: rows * m.pxH };
  });

  const PARAM_DEFS = [
    { key: "o2", label: "O₂", unit: "%", decimals: 2, min: 4, max: 18, warn: 19, limit: 21 },
    { key: "so2", label: "SO₂", unit: "mg/Nm³", decimals: 2, min: 5, max: 120, warn: 150, limit: 200 },
    { key: "co", label: "CO", unit: "mg/Nm³", decimals: 2, min: 10, max: 180, warn: 200, limit: 250 },
    { key: "no", label: "NO", unit: "mg/Nm³", decimals: 2, min: 15, max: 140, warn: 180, limit: 240 },
    { key: "no2", label: "NO₂", unit: "mg/Nm³", decimals: 2, min: 5, max: 65, warn: 85, limit: 110 },
    { key: "nox", label: "NOₓ", unit: "mg/Nm³", decimals: 2, min: 28, max: 280, warn: 320, limit: 400 },
    { key: "hcl", label: "HCl", unit: "mg/Nm³", decimals: 2, min: 0.5, max: 25, warn: 30, limit: 40 },
    { key: "pm", label: "PM", unit: "mg/Nm³", decimals: 2, min: 2, max: 40, warn: 45, limit: 60 },
    { key: "flow", label: "FLOW", unit: "Nm³/h", decimals: 2, min: 12000, max: 45000, warn: 50000, limit: 60000 },
    { key: "temp", label: "TEMP", unit: "°C", decimals: 2, min: 95, max: 165, warn: 180, limit: 210 },
    { key: "p", label: "P", unit: "kPa", decimals: 3, min: 0.05, max: 1.5, warn: 2.0, limit: 2.5 },
  ];

  const WATER_PARAM_DEFS = [
    { key: "cod", label: "COD", unit: "mg/L", decimals: 2, min: 15, max: 95, warn: 120, limit: 150 },
    { key: "tss", label: "TSS", unit: "mg/L", decimals: 2, min: 8, max: 65, warn: 80, limit: 100 },
    { key: "amoni", label: "AMONI", unit: "mg/L", decimals: 2, min: 0.5, max: 7.5, warn: 8.5, limit: 10 },
    { key: "ph", label: "pH", unit: "", decimals: 2, min: 6.2, max: 8.2, warn: 8.6, limit: 9.0 },
    { key: "color", label: "ĐỘ MÀU", unit: "Pt-Co", decimals: 2, min: 5, max: 35, warn: 45, limit: 50 },
  ];

  const ALL_PARAM_DEFS = [...PARAM_DEFS, ...WATER_PARAM_DEFS];

  function createDefaultMetrics() {
    const metrics = {};
    for (const p of ALL_PARAM_DEFS) {
      metrics[p.key] = null;
    }
    return metrics;
  }

  function createDefaultStations() {
    return [
      {
        id: 1,
        code: "Nước thải Nam",
        label: "TRẠM 1 · NƯỚC THẢI NAM",
        boardType: "water",
        enabled: true,
        metrics: createDefaultMetrics(),
      },
      {
        id: 2,
        code: "Khí thải Nam",
        label: "TRẠM 2 · KHÍ THẢI NAM",
        boardType: "gas",
        enabled: true,
        metrics: createDefaultMetrics(),
      },
      {
        id: 3,
        code: "Khí thải Bắc",
        label: "TRẠM 3 · KHÍ THẢI BẮC",
        boardType: "gas",
        enabled: true,
        metrics: createDefaultMetrics(),
      },
    ];
  }

  const DEFAULT_VISIBLE_KEYS = new Set(["so2", "co", "no", "no2", "o2"]);

  function createDefaultVisibleParams() {
    const visible = {};
    for (const p of PARAM_DEFS) {
      visible[p.key] = DEFAULT_VISIBLE_KEYS.has(p.key);
    }
    return visible;
  }

  function createEmptyCertSide(paramKey = "", paramLabel = "", visible = true) {
    return {
      visible,
      paramKey,
      paramLabel,
      pdfDataUrl: null,
      pdfName: "",
      deviceModel: "",
      certNumber: "",
      validUntil: "",
    };
  }

  function getStationParamKeys(station) {
    return station && station.boardType === "water"
      ? ["cod", "tss", "amoni", "ph", "color"]
      : ["so2", "co", "no", "no2", "o2"];
  }

  function createCertificatePage(station, index = 1, fixedId = null) {
    const isWater = station && station.boardType === "water";
    const inspKeys = isWater ? ["cod", "tss", "amoni", "ph"] : ["so2", "co", "no", "no2", "o2"];
    const paramMap = new Map(ALL_PARAM_DEFS.map((p) => [p.key, p]));
    const defaultInspKey = inspKeys[(index - 1) % inspKeys.length];
    const defaultCalKey = isWater ? "color" : defaultInspKey;
    const inspDef = paramMap.get(defaultInspKey);
    const calDef = paramMap.get(defaultCalKey);

    return {
      id: fixedId || `${station.id}-page-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      stationId: station.id,
      stationCode: station.code,
      stationLabel: station.label,
      boardType: station.boardType || "gas",
      pageNumber: index,
      inspection: createEmptyCertSide(
        defaultInspKey,
        inspDef ? inspDef.label : defaultInspKey.toUpperCase(),
        true
      ),
      calibration: createEmptyCertSide(
        defaultCalKey,
        calDef ? calDef.label : defaultCalKey.toUpperCase(),
        true
      ),
    };
  }

  function createDefaultCertificates(stations) {
    return (stations || []).map((st) => createCertificatePage(st, 1, `${st.id}-page-1`));
  }

  function createDefaultState() {
    const stations = createDefaultStations();
    const certificates = createDefaultCertificates(stations);
    return {
      isPresenting: false,
      lockDisplay: false,
      displayMode: "station", // "station" | "certificate"
      boardType: stations[0].boardType,
      stageWidth: 1560,
      stageHeight: 936,
      fullDisplayCover: true,
      brightness: 100,
      autoBrightness: false,
      logoDataUrl: "assets/polytex-logo.jpg",
      switchIntervalSec: 10,
      simIntervalSec: 5,
      dataQuality: "valid", // "valid" | "calibrating" | "maintenance"
      o2StandardMode: "normalized", // "normalized" | "actual"
      avgPeriodLabel: "TB 5 phút",
      activeStationId: 1,
      activeCertificateId: certificates[0] ? certificates[0].id : null,
      stations,
      certificates,
      visibleParams: createDefaultVisibleParams(),
      metrics: { ...stations[0].metrics },
      lastUpdatedAt: null,
    };
  }

  function getEnabledStations(state) {
    const enabled = (state.stations || []).filter((s) => s.enabled);
    return enabled.length > 0 ? enabled : state.stations.slice(0, 1);
  }

  function getActiveStation(state) {
    const enabled = getEnabledStations(state);
    return enabled.find((s) => s.id === state.activeStationId) || enabled[0];
  }

  function hasSideContent(side) {
    if (!side || side.visible === false) return false;
    return Boolean(
      side.pdfDataUrl ||
        (side.deviceModel && side.deviceModel.trim()) ||
        (side.certNumber && side.certNumber.trim()) ||
        (side.validUntil && side.validUntil.trim())
    );
  }

  function getEnabledCertificates(state) {
    const enabledStations = getEnabledStations(state);
    const stationOrder = new Map(enabledStations.map((s, idx) => [s.id, idx]));
    return (state.certificates || [])
      .filter(
        (c) =>
          stationOrder.has(c.stationId) &&
          (hasSideContent(c.inspection) || hasSideContent(c.calibration))
      )
      .sort((a, b) => {
        const sDiff = stationOrder.get(a.stationId) - stationOrder.get(b.stationId);
        if (sDiff !== 0) return sDiff;
        return (a.pageNumber || 1) - (b.pageNumber || 1);
      });
  }

  function getActiveCertificate(state) {
    const enabled = getEnabledCertificates(state);
    if (enabled.length === 0) {
      return (state.certificates || [])[0] || null;
    }
    return enabled.find((c) => c.id === state.activeCertificateId) || enabled[0];
  }

  function getActiveCertificatePair(state) {
    const active = getActiveCertificate(state);
    return { activeCertificate: active, activeCalibrationCert: active };
  }

  function addCertificatePage(state, stationId, explicitPage) {
    if (!Array.isArray(state.certificates)) state.certificates = [];
    const station = (state.stations || []).find((s) => s.id === Number(stationId));
    if (!station) return null;
    const existingCount = state.certificates.filter((c) => c.stationId === station.id).length;
    const page = explicitPage || createCertificatePage(station, existingCount + 1);
    page.pageNumber = existingCount + 1;
    state.certificates.push(page);
    return page;
  }

  function removeCertificatePage(state, pageId) {
    if (!Array.isArray(state.certificates)) return false;
    const target = state.certificates.find((c) => c.id === pageId);
    if (!target) return false;
    const sameStation = state.certificates.filter((c) => c.stationId === target.stationId);
    if (sameStation.length <= 1) return false;
    state.certificates = state.certificates.filter((c) => c.id !== pageId);
    // Đánh lại số trang cho trạm đó
    let n = 1;
    for (const c of state.certificates) {
      if (c.stationId === target.stationId) {
        c.pageNumber = n++;
      }
    }
    if (state.activeCertificateId === pageId) {
      const fallback = state.certificates.find((c) => c.stationId === target.stationId) || state.certificates[0];
      state.activeCertificateId = fallback ? fallback.id : null;
    }
    return true;
  }

  function stepStationRotation(state) {
    if (state.lockDisplay) {
      state.lastUpdatedAt = Date.now();
      return getActiveStation(state);
    }
    const enabledStations = getEnabledStations(state);
    const enabledCerts = getEnabledCertificates(state);

    if (state.displayMode === "certificate") {
      const certIdx = enabledCerts.findIndex((c) => c.id === state.activeCertificateId);
      if (certIdx >= 0 && certIdx + 1 < enabledCerts.length) {
        const nextCert = enabledCerts[certIdx + 1];
        state.activeCertificateId = nextCert.id;
      } else {
        // Đã chiếu xong các chứng chỉ -> quay lại trạm đầu tiên
        const firstSt = enabledStations[0];
        state.displayMode = "station";
        state.activeStationId = firstSt.id;
        state.boardType = firstSt.boardType || "gas";
        state.metrics = { ...firstSt.metrics };
      }
      state.lastUpdatedAt = Date.now();
      return getActiveStation(state);
    }

    const idx = enabledStations.findIndex((s) => s.id === state.activeStationId);
    if (idx >= 0 && idx + 1 < enabledStations.length) {
      const next = enabledStations[idx + 1];
      state.displayMode = "station";
      state.activeStationId = next.id;
      state.boardType = next.boardType || "gas";
      state.metrics = { ...next.metrics };
    } else if (enabledCerts.length > 0) {
      // Đã chiếu xong các trạm đang bật -> chuyển sang lượt trình bày chứng chỉ
      state.displayMode = "certificate";
      state.activeCertificateId = enabledCerts[0].id;
    } else {
      const firstSt = enabledStations[0];
      state.displayMode = "station";
      state.activeStationId = firstSt.id;
      state.boardType = firstSt.boardType || "gas";
      state.metrics = { ...firstSt.metrics };
    }

    state.lastUpdatedAt = Date.now();
    return getActiveStation(state);
  }

  function updateCertificate(state, certPatch) {
    if (!certPatch || !certPatch.id || !Array.isArray(state.certificates)) return null;
    const cert = state.certificates.find((c) => c.id === certPatch.id);
    if (!cert) return null;
    if (typeof certPatch.enabled === "boolean") {
      cert.enabled = certPatch.enabled;
    }
    if (certPatch.inspection && typeof certPatch.inspection === "object") {
      cert.inspection = { ...cert.inspection, ...certPatch.inspection };
    }
    if (certPatch.calibration && typeof certPatch.calibration === "object") {
      cert.calibration = { ...cert.calibration, ...certPatch.calibration };
    }
    return cert;
  }

  function updateActiveMetrics(state, metricsPatch) {
    const active = getActiveStation(state);
    if (active) {
      active.metrics = { ...active.metrics, ...metricsPatch };
      state.metrics = { ...active.metrics };
    } else {
      state.metrics = { ...state.metrics, ...metricsPatch };
    }
    state.lastUpdatedAt = Date.now();
  }

  function updateAllStationsMetrics(state, metricsByStationId) {
    if (!metricsByStationId || typeof metricsByStationId !== "object") return;
    for (const s of state.stations) {
      if (metricsByStationId[s.id]) {
        s.metrics = { ...s.metrics, ...metricsByStationId[s.id] };
      }
    }
    const active = getActiveStation(state);
    if (active) state.metrics = { ...active.metrics };
    state.lastUpdatedAt = Date.now();
  }

  function applyVisibleParams(state, patch) {
    if (!patch || typeof patch !== "object") return;
    if (!state.visibleParams) state.visibleParams = createDefaultVisibleParams();
    for (const p of PARAM_DEFS) {
      if (typeof patch[p.key] === "boolean") {
        state.visibleParams[p.key] = patch[p.key];
      }
    }
    // Luôn giữ ít nhất 1 chỉ số hiển thị
    const anyVisible = PARAM_DEFS.some((p) => state.visibleParams[p.key]);
    if (!anyVisible && PARAM_DEFS[0]) {
      state.visibleParams[PARAM_DEFS[0].key] = true;
    }
  }

  function applyStationsEnabled(state, enabledMap) {
    if (!enabledMap || typeof enabledMap !== "object") return;
    let enabledCount = 0;
    for (const s of state.stations) {
      if (typeof enabledMap[s.id] === "boolean") {
        s.enabled = enabledMap[s.id];
      }
      if (s.enabled) enabledCount++;
    }
    // Luôn giữ ít nhất 1 trạm hoạt động
    if (enabledCount === 0 && state.stations[0]) {
      state.stations[0].enabled = true;
    }
    // Khi thay đổi danh sách trạm, reset về trạm đầu tiên đang bật
    const enabled = getEnabledStations(state);
    const first = enabled[0];
    state.activeStationId = first.id;
    state.boardType = first.boardType || "gas";
    state.metrics = { ...first.metrics };
  }

  /**
   * Lên lịch lặp khớp mốc thời gian thực (ví dụ 10s -> :00, :10, :20...; 60s -> :00 mỗi phút).
   * Dùng setTimeout đệ quy để không bị trôi nhịp khi chạy 24/7.
   */
  function scheduleAlignedInterval(intervalSec, callback) {
    const sec = Math.max(1, Math.round(Number(intervalSec) || 10));
    const ms = sec * 1000;
    let timerId = null;
    let stopped = false;

    const arm = () => {
      if (stopped) return;
      const d = new Date();
      const msInDay =
        ((d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds()) * 1000) +
        d.getMilliseconds();
      // +25ms để đảm bảo đồng hồ đã bước qua mốc :00/:10/:20 trước khi nhảy dữ liệu
      const delay = (ms - (msInDay % ms)) + 25;
      timerId = setTimeout(() => {
        if (stopped) return;
        callback();
        arm();
      }, delay);
    };

    arm();
    return () => {
      stopped = true;
      if (timerId) clearTimeout(timerId);
    };
  }

  const exported = {
    PANEL_MM,
    DISPLAY_PROFILE,
    MODULE_PRESETS,
    PARAM_DEFS,
    WATER_PARAM_DEFS,
    ALL_PARAM_DEFS,
    createDefaultMetrics,
    createDefaultStations,
    createDefaultCertificates,
    createCertificatePage,
    addCertificatePage,
    removeCertificatePage,
    createDefaultVisibleParams,
    createDefaultState,
    getEnabledStations,
    getActiveStation,
    getEnabledCertificates,
    getActiveCertificate,
    getActiveCertificatePair,
    updateCertificate,
    stepStationRotation,
    updateActiveMetrics,
    updateAllStationsMetrics,
    applyStationsEnabled,
    applyVisibleParams,
    scheduleAlignedInterval,
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = exported;
  } else {
    root.BIWASE_CONSTANTS = exported;
  }
})(typeof globalThis !== "undefined" ? globalThis : this);
