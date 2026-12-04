const {
  MODULE_PRESETS,
  PARAM_DEFS,
  ALL_PARAM_DEFS,
  createDefaultStations,
  createDefaultCertificates,
  createCertificatePage,
  createDefaultVisibleParams,
  scheduleAlignedInterval,
} = window.BIWASE_CONSTANTS;
const transport = window.ledTransport;

const statusBadge = document.getElementById("statusBadge");
const statusText = document.getElementById("statusText");
const btnLockRotation = document.getElementById("btnLockRotation");
const btnTogglePlay = document.getElementById("btnTogglePlay");
const activeStationPill = document.getElementById("activeStationPill");
const lastUpdatedEl = document.getElementById("lastUpdated");

const stageArea = document.getElementById("stageArea");
const stageBox = document.getElementById("stageBox");
const previewFrame = document.getElementById("previewFrame");

const btnSettings = document.getElementById("btnSettings");
const settingsBackdrop = document.getElementById("settingsBackdrop");
const btnCloseSettings = document.getElementById("btnCloseSettings");
const presetSelect = document.getElementById("presetSelect");
const customSizeRow = document.getElementById("customSizeRow");
const inputWidth = document.getElementById("inputWidth");
const inputHeight = document.getElementById("inputHeight");
const brightnessRange = document.getElementById("brightnessRange");
const brightnessVal = document.getElementById("brightnessVal");
const btnAutoBrightness = document.getElementById("btnAutoBrightness");
const stationsGrid = document.getElementById("stationsGrid");
const paramsGrid = document.getElementById("paramsGrid");
const inputSwitchInterval = document.getElementById("inputSwitchInterval");
const intervalFieldLabel = document.getElementById("intervalFieldLabel");
const inputLogoFile = document.getElementById("inputLogoFile");
const btnPickLogo = document.getElementById("btnPickLogo");
const btnClearLogo = document.getElementById("btnClearLogo");
const logoStatus = document.getElementById("logoStatus");

const devActions = document.getElementById("devActions");
const btnSimulate = document.getElementById("btnSimulate");

const certStationSelect = document.getElementById("certStationSelect");
const certPagesTabs = document.getElementById("certPagesTabs");
const btnAddCertPage = document.getElementById("btnAddCertPage");
const inspParamSelect = document.getElementById("inspParamSelect");
const calParamSelect = document.getElementById("calParamSelect");
const btnSaveCert = document.getElementById("btnSaveCert");
const inspVisCard = document.getElementById("inspVisCard");
const inspVisibleCheck = document.getElementById("inspVisibleCheck");
const inspPdfFile = document.getElementById("inspPdfFile");
const btnPickInspPdf = document.getElementById("btnPickInspPdf");
const btnClearInspPdf = document.getElementById("btnClearInspPdf");
const inspA4Box = document.getElementById("inspA4Box");
const inspVisPdf = document.getElementById("inspVisPdf");
const inspVisImg = document.getElementById("inspVisImg");
const inspVisPlaceholder = document.getElementById("inspVisPlaceholder");
const inspVisDeviceLabelZh = document.getElementById("inspVisDeviceLabelZh");
const inspDeviceInput = document.getElementById("inspDeviceInput");
const inspCertNoInput = document.getElementById("inspCertNoInput");
const inspValidUntilInput = document.getElementById("inspValidUntilInput");
const calVisCard = document.getElementById("calVisCard");
const calVisibleCheck = document.getElementById("calVisibleCheck");
const calPdfFile = document.getElementById("calPdfFile");
const btnPickCalPdf = document.getElementById("btnPickCalPdf");
const btnClearCalPdf = document.getElementById("btnClearCalPdf");
const calA4Box = document.getElementById("calA4Box");
const calVisPdf = document.getElementById("calVisPdf");
const calVisImg = document.getElementById("calVisImg");
const calVisPlaceholder = document.getElementById("calVisPlaceholder");
const calVisDeviceLabelZh = document.getElementById("calVisDeviceLabelZh");
const calDeviceInput = document.getElementById("calDeviceInput");
const calCertNoInput = document.getElementById("calCertNoInput");
const calValidUntilInput = document.getElementById("calValidUntilInput");

const toast = document.getElementById("toast");
const toastText = document.getElementById("toastText");
const btnToastUndo = document.getElementById("btnToastUndo");

let isPresenting = false;
let lockDisplay = false;
let displayMode = "station";
let boardType = "water";
let stageW = 1560;
let stageH = 936;
let brightness = 100;
let autoBrightness = false;
let previewScale = 1;
let logoDataUrl = null;
let stations = createDefaultStations();
let certificates = createDefaultCertificates ? createDefaultCertificates(stations) : [];
let activeCertificateId = certificates[0] ? certificates[0].id : null;
let editingCertId = activeCertificateId;
let visibleParams = createDefaultVisibleParams();
let activeStationId = 1;
let stationLabel = "TRẠM 1 · NƯỚC THẢI NAM";
let switchIntervalSec = 10;
let simIntervalSec = 5;
let currentMetrics = {};
let stopSimTimer = null;
let toastTimer = null;
let undoAction = null;

function buildPresetOptions() {
  presetSelect.innerHTML = "";
  for (const m of MODULE_PRESETS) {
    const opt = document.createElement("option");
    opt.value = `${m.width}x${m.height}`;
    opt.textContent = `${m.label || m.id} (${m.width} × ${m.height})`;
    presetSelect.appendChild(opt);
  }
  const custom = document.createElement("option");
  custom.value = "custom";
  custom.textContent = "Tùy chỉnh";
  presetSelect.appendChild(custom);
}

function showToast(message, { isError = false, onUndo = null } = {}) {
  if (toastTimer) clearTimeout(toastTimer);
  toastText.textContent = message;
  toast.classList.toggle("error", isError);
  undoAction = onUndo;
  btnToastUndo.hidden = typeof onUndo !== "function";
  toast.hidden = false;
  toastTimer = setTimeout(() => {
    toast.hidden = true;
    undoAction = null;
  }, onUndo ? 6000 : 3000);
}

btnToastUndo.addEventListener("click", () => {
  if (typeof undoAction === "function") {
    const fn = undoAction;
    undoAction = null;
    toast.hidden = true;
    fn();
  }
});

function markUpdatedNow() {
  const now = new Date();
  lastUpdatedEl.textContent = `Cập nhật ${now.toLocaleTimeString("vi-VN", { hour12: false })}`;
}

function layoutPreview() {
  const availW = Math.max(240, stageArea.clientWidth);
  const availH = Math.max(120, stageArea.clientHeight);
  previewScale = Math.min(availW / stageW, availH / stageH);

  stageBox.style.width = `${Math.round(stageW * previewScale)}px`;
  stageBox.style.height = `${Math.round(stageH * previewScale)}px`;

  previewFrame.style.width = `${stageW}px`;
  previewFrame.style.height = `${stageH}px`;
  previewFrame.style.transform = `scale(${previewScale})`;
}

function getSelectedCert(id = editingCertId) {
  return certificates.find((c) => c.id === id) || certificates[0] || null;
}

function getPreviewCertificate() {
  return (
    certificates.find((c) => c.id === activeCertificateId) ||
    getSelectedCert()
  );
}

function syncPreview() {
  if (previewFrame.contentWindow) {
    const activePage = getPreviewCertificate();
    previewFrame.contentWindow.postMessage(
      {
        type: "preview-state",
        payload: {
          displayMode,
          boardType,
          stageWidth: stageW,
          stageHeight: stageH,
          brightness,
          autoBrightness,
          logoDataUrl,
          stationLabel,
          switchIntervalSec,
          visibleParams,
          metrics: currentMetrics,
          certificates,
          activeCertificate: activePage,
          activeCalibrationCert: activePage,
        },
      },
      "*"
    );
  }
}

function renderPresentationStatus() {
  statusBadge.classList.toggle("live", isPresenting);
  statusText.textContent = isPresenting ? "Đang phát" : "Đã dừng";
  btnTogglePlay.textContent = isPresenting ? "Dừng" : "Phát";
  btnTogglePlay.classList.toggle("stopping", isPresenting);
  if (btnLockRotation) {
    btnLockRotation.classList.toggle("active", lockDisplay);
    btnLockRotation.textContent = lockDisplay ? "Đang giữ màn hình" : "Giữ màn hình";
  }
}

function renderBrightnessControls() {
  brightnessRange.value = brightness;
  brightnessRange.disabled = autoBrightness;
  brightnessVal.textContent = autoBrightness
    ? new Date().getHours() >= 6 && new Date().getHours() < 18
      ? "100%"
      : "25%"
    : `${brightness}%`;
  btnAutoBrightness.classList.toggle("active", autoBrightness);
}

function renderStationsGrid() {
  if (!stationsGrid) return;
  const enabledCount = stations.filter((s) => s.enabled).length;
  intervalFieldLabel.textContent =
    enabledCount <= 1
      ? "Thời gian cập nhật lại dữ liệu (giây)"
      : "Thời gian chuyển màn hình (giây)";

  stationsGrid.innerHTML = "";
  for (const s of stations) {
    const row = document.createElement("label");
    row.className = "station-toggle-row";
    row.innerHTML = `
      <span class="station-toggle-label">${s.id}. ${s.code}</span>
      <span class="switch">
        <input type="checkbox" ${s.enabled ? "checked" : ""} data-station-id="${s.id}" />
        <span class="switch-slider"></span>
      </span>
    `;
    const checkbox = row.querySelector("input");
    checkbox.addEventListener("change", () => {
      const nextEnabled = checkbox.checked;
      const otherEnabled = stations.some((st) => st.id !== s.id && st.enabled);
      if (!nextEnabled && !otherEnabled) {
        checkbox.checked = true;
        showToast("Cần bật ít nhất 1 trạm", { isError: true });
        return;
      }
      s.enabled = nextEnabled;
      const firstEnabled = stations.find((st) => st.enabled) || stations[0];
      if (firstEnabled) {
        activeStationId = firstEnabled.id;
        boardType = firstEnabled.boardType || "gas";
        stationLabel = firstEnabled.label;
        activeStationPill.textContent = firstEnabled.code;
        currentMetrics = { ...firstEnabled.metrics };
      }
      const enabledMap = { [s.id]: nextEnabled };
      renderStationsGrid();
      syncPreview();
      transport.updateConfig({ stationsEnabled: enabledMap });
      if (stopSimTimer) {
        runSimTick();
      }
      showToast(`${nextEnabled ? "Đã bật" : "Đã tắt"} trạm ${s.code}`);
    });
    stationsGrid.appendChild(row);
  }
}

function renderParamsGrid() {
  if (!paramsGrid) return;
  paramsGrid.innerHTML = "";
  for (const p of PARAM_DEFS) {
    const isVisible = visibleParams[p.key] !== false;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `param-chip${isVisible ? " active" : ""}`;
    btn.textContent = p.label;
    btn.title = isVisible ? `Đang hiện ${p.label} — bấm để ẩn` : `Đang ẩn ${p.label} — bấm để hiện`;
    btn.addEventListener("click", () => {
      const next = !isVisible;
      const otherVisible = PARAM_DEFS.some((other) => other.key !== p.key && visibleParams[other.key] !== false);
      if (!next && !otherVisible) {
        showToast("Cần hiển thị ít nhất 1 chỉ số", { isError: true });
        return;
      }
      visibleParams[p.key] = next;
      renderParamsGrid();
      syncPreview();
      transport.updateConfig({ visibleParams: { [p.key]: next } });
      showToast(`${next ? "Đã hiện" : "Đã ẩn"} ${p.label}`);
    });
    paramsGrid.appendChild(btn);
  }

  // Ô thứ 12 giúp lưới 3×4 cân đối, bấm để hiện lại toàn bộ chỉ số
  const allBtn = document.createElement("button");
  allBtn.type = "button";
  allBtn.className = "param-chip param-chip-all";
  allBtn.textContent = "Hiện tất cả";
  allBtn.addEventListener("click", () => {
    const patch = {};
    for (const p of PARAM_DEFS) {
      visibleParams[p.key] = true;
      patch[p.key] = true;
    }
    renderParamsGrid();
    syncPreview();
    transport.updateConfig({ visibleParams: patch });
    showToast("Đã hiện lại tất cả chỉ số");
  });
  paramsGrid.appendChild(allBtn);
}

function applyState(state) {
  isPresenting = Boolean(state.isPresenting);
  if (typeof state.lockDisplay === "boolean") {
    lockDisplay = state.lockDisplay;
  }
  if (state.displayMode === "station" || state.displayMode === "certificate") {
    displayMode = state.displayMode;
  }
  if (state.boardType === "water" || state.boardType === "gas") {
    boardType = state.boardType;
  }
  stageW = state.stageWidth || 1560;
  stageH = state.stageHeight || 936;
  if (typeof state.brightness === "number") brightness = state.brightness;
  if (typeof state.autoBrightness === "boolean") autoBrightness = state.autoBrightness;
  logoDataUrl = state.logoDataUrl || null;
  const settingsOpen = Boolean(settingsBackdrop && !settingsBackdrop.hidden);
  if (Array.isArray(state.stations) && state.stations.length > 0) stations = state.stations;
  if (!settingsOpen && Array.isArray(state.certificates) && state.certificates.length > 0) {
    certificates = state.certificates;
  }
  if (typeof state.activeCertificateId === "string") activeCertificateId = state.activeCertificateId;
  if (state.visibleParams && typeof state.visibleParams === "object") visibleParams = { ...state.visibleParams };
  if (typeof state.activeStationId === "number") activeStationId = state.activeStationId;
  if (state.stationLabel) stationLabel = state.stationLabel;
  if (typeof state.switchIntervalSec === "number") switchIntervalSec = state.switchIntervalSec;
  if (typeof state.simIntervalSec === "number") simIntervalSec = state.simIntervalSec;
  currentMetrics = { ...state.metrics };

  const activeObj = stations.find((s) => s.id === activeStationId);
  if (activeObj && activeObj.boardType) boardType = activeObj.boardType;
  if (displayMode === "certificate") {
    const c = getPreviewCertificate();
    activeStationPill.textContent = c ? `Chứng chỉ · ${c.stationCode} (Trang ${c.pageNumber || 1})` : "Chứng chỉ";
  } else {
    activeStationPill.textContent = activeObj ? activeObj.code : stationLabel;
  }
  if (document.activeElement !== inputSwitchInterval) {
    inputSwitchInterval.value = switchIntervalSec;
  }

  renderPresentationStatus();
  renderBrightnessControls();
  renderStationsGrid();
  renderParamsGrid();
  if (!settingsOpen) {
    renderCertificateEditor();
  }

  inputWidth.value = stageW;
  inputHeight.value = stageH;
  const presetVal = `${stageW}x${stageH}`;
  const hasPreset = Array.from(presetSelect.options).some((o) => o.value === presetVal);
  presetSelect.value = hasPreset ? presetVal : "custom";
  customSizeRow.hidden = hasPreset;

  btnClearLogo.hidden = !logoDataUrl;
  if (!logoDataUrl) {
    logoStatus.textContent = "Chưa có logo";
  } else if (logoDataUrl === "assets/polytex-logo.jpg") {
    logoStatus.textContent = "Logo Polytex (mặc định)";
  }

  if (Object.values(currentMetrics).some((v) => v !== null && v !== undefined && v !== "")) {
    markUpdatedNow();
  }

  layoutPreview();
  syncPreview();
}

// --- Nút Phát / Dừng & Giữ màn hình ---
if (btnLockRotation) {
  btnLockRotation.addEventListener("click", () => {
    lockDisplay = !lockDisplay;
    renderPresentationStatus();
    transport.updateConfig({ lockDisplay });
    showToast(lockDisplay ? "Đã giữ cố định màn hình hiện tại" : "Đã bật lại tự động xoay màn hình");
  });
}

btnTogglePlay.addEventListener("click", () => {
  if (isPresenting) {
    isPresenting = false;
    renderPresentationStatus();
    transport.stopPresentation();
  } else {
    isPresenting = true;
    renderPresentationStatus();
    transport.startPresentation();
  }
});

// --- Sheet Cấu hình (Auto-apply + Undo) ---
function openSettings() {
  renderCertificateEditor();
  settingsBackdrop.hidden = false;
}

function closeSettings() {
  settingsBackdrop.hidden = true;
}

btnSettings.addEventListener("click", openSettings);
btnCloseSettings.addEventListener("click", closeSettings);
settingsBackdrop.addEventListener("click", (e) => {
  if (e.target === settingsBackdrop) closeSettings();
});

function applyConfigWithUndo(nextW, nextH, label) {
  const prevW = stageW;
  const prevH = stageH;
  stageW = nextW;
  stageH = nextH;
  layoutPreview();
  syncPreview();
  transport.updateConfig({ stageWidth: nextW, stageHeight: nextH });
  markUpdatedNow();

  showToast(`Đã chuyển sang ${label}`, {
    onUndo: () => {
      stageW = prevW;
      stageH = prevH;
      inputWidth.value = prevW;
      inputHeight.value = prevH;
      const pv = `${prevW}x${prevH}`;
      const has = Array.from(presetSelect.options).some((o) => o.value === pv);
      presetSelect.value = has ? pv : "custom";
      customSizeRow.hidden = has;
      layoutPreview();
      syncPreview();
      transport.updateConfig({ stageWidth: prevW, stageHeight: prevH });
    },
  });
}

presetSelect.addEventListener("change", () => {
  if (presetSelect.value === "custom") {
    customSizeRow.hidden = false;
    inputWidth.focus();
    return;
  }
  customSizeRow.hidden = true;
  const [w, h] = presetSelect.value.split("x").map(Number);
  inputWidth.value = w;
  inputHeight.value = h;
  const label = presetSelect.options[presetSelect.selectedIndex].textContent;
  applyConfigWithUndo(w, h, label);
});

[inputWidth, inputHeight].forEach((el) => {
  el.addEventListener("change", () => {
    const w = Math.max(320, Number(inputWidth.value) || 1560);
    const h = Math.max(64, Number(inputHeight.value) || 936);
    inputWidth.value = w;
    inputHeight.value = h;
    applyConfigWithUndo(w, h, `${w} × ${h}`);
  });
});

if (brightnessRange) {
  brightnessRange.addEventListener("input", () => {
    brightness = Math.min(100, Math.max(10, Number(brightnessRange.value) || 100));
    renderBrightnessControls();
    syncPreview();
  });
  brightnessRange.addEventListener("change", () => {
    transport.updateConfig({ brightness });
    showToast(`Độ sáng: ${brightness}%`);
  });
}

if (btnAutoBrightness) {
  btnAutoBrightness.addEventListener("click", () => {
    autoBrightness = !autoBrightness;
    renderBrightnessControls();
    syncPreview();
    transport.updateConfig({ autoBrightness });
    showToast(autoBrightness ? "Đã bật độ sáng tự động (ngày/đêm)" : "Đã tắt độ sáng tự động");
  });
}

inputSwitchInterval.addEventListener("change", () => {
  const sec = Math.max(1, Math.min(3600, Math.round(Number(inputSwitchInterval.value) || 10)));
  const prevSec = switchIntervalSec;
  switchIntervalSec = sec;
  inputSwitchInterval.value = sec;
  transport.updateConfig({ switchIntervalSec: sec });
  showToast(`Chu kỳ: ${sec} giây`, {
    onUndo: () => {
      switchIntervalSec = prevSec;
      inputSwitchInterval.value = prevSec;
      transport.updateConfig({ switchIntervalSec: prevSec });
    },
  });
});

btnPickLogo.addEventListener("click", () => inputLogoFile.click());

inputLogoFile.addEventListener("change", () => {
  const file = inputLogoFile.files && inputLogoFile.files[0];
  if (!file) return;
  const prevLogo = logoDataUrl;
  const reader = new FileReader();
  reader.onload = () => {
    logoDataUrl = typeof reader.result === "string" ? reader.result : null;
    logoStatus.textContent = file.name;
    btnClearLogo.hidden = !logoDataUrl;
    syncPreview();
    transport.updateConfig({ logoDataUrl });
    showToast("Đã cập nhật logo", {
      onUndo: () => {
        logoDataUrl = prevLogo;
        btnClearLogo.hidden = !prevLogo;
        logoStatus.textContent = prevLogo ? "Logo trước đó" : "Mặc định";
        syncPreview();
        transport.updateConfig({ logoDataUrl: prevLogo });
      },
    });
  };
  reader.readAsDataURL(file);
});

btnClearLogo.addEventListener("click", () => {
  const prevLogo = logoDataUrl;
  inputLogoFile.value = "";
  logoDataUrl = null;
  logoStatus.textContent = "Mặc định";
  btnClearLogo.hidden = true;
  syncPreview();
  transport.updateConfig({ logoDataUrl: null });
  showToast("Đã xóa logo", {
    onUndo: () => {
      logoDataUrl = prevLogo;
      btnClearLogo.hidden = !prevLogo;
      logoStatus.textContent = "Đã khôi phục";
      syncPreview();
      transport.updateConfig({ logoDataUrl: prevLogo });
    },
  });
});

// --- Quản lý chứng chỉ (Kiểm định & Hiệu chuẩn) ---
function populateCertSelectors() {
  if (!certStationSelect) return;
  if ((!certificates || certificates.length === 0) && typeof createDefaultCertificates === "function") {
    certificates = createDefaultCertificates(stations);
  }
  const currentCert = getSelectedCert();
  const currentStationId = currentCert ? currentCert.stationId : stations[0]?.id || 1;

  certStationSelect.innerHTML = "";
  for (const s of stations) {
    const opt = document.createElement("option");
    opt.value = String(s.id);
    opt.textContent = `${s.id}. ${s.code}`;
    certStationSelect.appendChild(opt);
  }
  certStationSelect.value = String(currentStationId);

  const selectedStationId = Number(certStationSelect.value) || (stations[0]?.id || 1);
  const selectedStation = stations.find((s) => s.id === selectedStationId);
  const isWaterStation = selectedStation && selectedStation.boardType === "water";

  let stationPages = certificates.filter((c) => c.stationId === selectedStationId);
  if (stationPages.length === 0 && typeof createCertificatePage === "function" && selectedStation) {
    const first = createCertificatePage(selectedStation, 1, `${selectedStation.id}-page-1`);
    certificates.push(first);
    stationPages = [first];
  }

  const activePage = stationPages.find((p) => p.id === editingCertId) || stationPages[0];
  if (activePage) editingCertId = activePage.id;

  // Render các tab Trang 1, Trang 2...
  if (certPagesTabs) {
    certPagesTabs.innerHTML = "";
    stationPages.forEach((p, idx) => {
      const tab = document.createElement("button");
      tab.type = "button";
      tab.className = `cert-page-tab${p.id === editingCertId ? " active" : ""}`;
      const labelSpan = document.createElement("span");
      labelSpan.textContent = `Trang ${idx + 1}`;
      tab.appendChild(labelSpan);

      if (stationPages.length > 1) {
        const del = document.createElement("span");
        del.className = "cert-page-del";
        del.textContent = "✕";
        del.title = `Xóa Trang ${idx + 1}`;
        del.addEventListener("click", (e) => {
          e.stopPropagation();
          certificates = certificates.filter((c) => c.id !== p.id);
          let n = 1;
          for (const c of certificates) {
            if (c.stationId === selectedStationId) c.pageNumber = n++;
          }
          const remaining = certificates.filter((c) => c.stationId === selectedStationId);
          if (editingCertId === p.id && remaining[0]) {
            editingCertId = remaining[0].id;
          }
          if (activeCertificateId === p.id && remaining[0]) {
            activeCertificateId = remaining[0].id;
          }
          renderCertificateEditor();
          if (displayMode === "certificate") syncPreview();
          transport.updateConfig({ certificateRemove: p.id });
          showToast(`Đã xóa Trang ${idx + 1}`);
        });
        tab.appendChild(del);
      }

      tab.addEventListener("click", () => {
        editingCertId = p.id;
        renderCertificateEditor();
        if (displayMode === "certificate") {
          activeCertificateId = p.id;
          activeStationPill.textContent = `Chứng chỉ · ${p.stationCode} (Trang ${idx + 1})`;
          syncPreview();
          transport.updateConfig({ activeCertificateId: p.id });
        }
      });

      certPagesTabs.appendChild(tab);
    });
  }

  // Trạm nước: Kiểm định không có Độ màu; Hiệu chuẩn chỉ có Độ màu
  const inspKeys = isWaterStation ? ["cod", "tss", "amoni", "ph"] : ["so2", "co", "no", "no2", "o2"];
  const calKeys = isWaterStation ? ["color"] : ["so2", "co", "no", "no2", "o2"];
  const paramMap = new Map((ALL_PARAM_DEFS || PARAM_DEFS).map((p) => [p.key, p]));

  if (inspParamSelect && activePage) {
    inspParamSelect.innerHTML = "";
    for (const key of inspKeys) {
      const def = paramMap.get(key);
      const opt = document.createElement("option");
      opt.value = key;
      opt.textContent = def ? def.label : key.toUpperCase();
      inspParamSelect.appendChild(opt);
    }
    const curKey = activePage.inspection?.paramKey;
    inspParamSelect.value = inspKeys.includes(curKey) ? curKey : inspKeys[0];
  }

  if (calParamSelect && activePage) {
    calParamSelect.innerHTML = "";
    for (const key of calKeys) {
      const def = paramMap.get(key);
      const opt = document.createElement("option");
      opt.value = key;
      opt.textContent = def ? def.label : key.toUpperCase();
      calParamSelect.appendChild(opt);
    }
    const curKey = activePage.calibration?.paramKey;
    calParamSelect.value = calKeys.includes(curKey) ? curKey : calKeys[0];
  }
}

const ctrlPdfBlobCache = new Map();
function getCtrlCachedPdfUrl(dataUrl) {
  if (!dataUrl || !dataUrl.startsWith("data:application/pdf")) return "";
  if (ctrlPdfBlobCache.has(dataUrl)) return ctrlPdfBlobCache.get(dataUrl);
  try {
    const commaIdx = dataUrl.indexOf(",");
    if (commaIdx < 0) return dataUrl;
    const bin = atob(dataUrl.slice(commaIdx + 1));
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const blobUrl = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
    ctrlPdfBlobCache.set(dataUrl, blobUrl);
    return blobUrl;
  } catch (_) {
    return dataUrl;
  }
}

function renderVisualA4(pdfEl, imgEl, placeholderEl, dataUrl) {
  const src = dataUrl || "";
  const isPdf = src.startsWith("data:application/pdf");
  const isImg = src.startsWith("data:image/");
  if (pdfEl) {
    if (isPdf) {
      if (pdfEl.dataset.rawSrc !== src) {
        pdfEl.dataset.rawSrc = src;
        pdfEl.src = `${getCtrlCachedPdfUrl(src)}#toolbar=0&navpanes=0&scrollbar=0&view=Fit`;
      }
      pdfEl.hidden = false;
    } else {
      pdfEl.hidden = true;
      pdfEl.removeAttribute("src");
      delete pdfEl.dataset.rawSrc;
    }
  }
  if (imgEl) {
    if (isImg) {
      if (imgEl.src !== src) imgEl.src = src;
      imgEl.hidden = false;
    } else {
      imgEl.hidden = true;
      imgEl.removeAttribute("src");
    }
  }
  if (placeholderEl) {
    placeholderEl.hidden = isPdf || isImg;
  }
}

function renderCertificateEditor() {
  if (!certStationSelect) return;
  populateCertSelectors();
  const cert = getSelectedCert();
  if (!cert) return;

  const insp = cert.inspection || {};
  const inspVisible = insp.visible !== false;
  if (inspVisDeviceLabelZh) {
    inspVisDeviceLabelZh.textContent = `測量設備：${insp.paramLabel || "---"}`;
  }
  if (inspVisibleCheck) inspVisibleCheck.checked = inspVisible;
  if (inspVisCard) inspVisCard.classList.toggle("is-hidden", !inspVisible);
  if (inspDeviceInput) inspDeviceInput.value = insp.deviceModel || "";
  if (inspCertNoInput) inspCertNoInput.value = insp.certNumber || "";
  if (inspValidUntilInput) inspValidUntilInput.value = insp.validUntil || "";
  if (btnClearInspPdf) btnClearInspPdf.hidden = !insp.pdfDataUrl;
  renderVisualA4(inspVisPdf, inspVisImg, inspVisPlaceholder, insp.pdfDataUrl);

  const cal = cert.calibration || {};
  const calVisible = cal.visible !== false;
  if (calVisDeviceLabelZh) {
    calVisDeviceLabelZh.textContent = `測量設備：${cal.paramLabel || "---"}`;
  }
  if (calVisibleCheck) calVisibleCheck.checked = calVisible;
  if (calVisCard) calVisCard.classList.toggle("is-hidden", !calVisible);
  if (calDeviceInput) calDeviceInput.value = cal.deviceModel || "";
  if (calCertNoInput) calCertNoInput.value = cal.certNumber || "";
  if (calValidUntilInput) calValidUntilInput.value = cal.validUntil || "";
  if (btnClearCalPdf) btnClearCalPdf.hidden = !cal.pdfDataUrl;
  renderVisualA4(calVisPdf, calVisImg, calVisPlaceholder, cal.pdfDataUrl);
}

function commitCertSide(sideKey, patch) {
  const cert = getSelectedCert();
  if (!cert) return;
  cert[sideKey] = { ...(cert[sideKey] || {}), ...patch };
  if (displayMode === "certificate" && activeCertificateId === cert.id) {
    syncPreview();
  }
  transport.updateConfig({ certificateUpdate: { id: cert.id, [sideKey]: patch } });
}

if (certStationSelect) {
  certStationSelect.addEventListener("change", () => {
    const stId = Number(certStationSelect.value);
    const first = certificates.find((c) => c.stationId === stId);
    if (first) editingCertId = first.id;
    renderCertificateEditor();
  });
}

if (btnAddCertPage) {
  btnAddCertPage.addEventListener("click", () => {
    const stId = Number(certStationSelect.value) || (stations[0]?.id || 1);
    const station = stations.find((s) => s.id === stId);
    if (!station || typeof createCertificatePage !== "function") return;
    const count = certificates.filter((c) => c.stationId === stId).length;
    const newPage = createCertificatePage(station, count + 1);
    certificates.push(newPage);
    editingCertId = newPage.id;
    renderCertificateEditor();
    if (displayMode === "certificate") {
      activeCertificateId = newPage.id;
      activeStationPill.textContent = `Chứng chỉ · ${station.code} (Trang ${newPage.pageNumber})`;
      syncPreview();
      transport.updateConfig({
        certificateAdd: { stationId: stId, page: newPage },
        activeCertificateId: newPage.id,
      });
    } else {
      transport.updateConfig({ certificateAdd: { stationId: stId, page: newPage } });
    }
    showToast(`Đã thêm Trang ${newPage.pageNumber} cho ${station.code}`);
  });
}

[
  [inspParamSelect, "inspection"],
  [calParamSelect, "calibration"],
].forEach(([sel, sideKey]) => {
  if (!sel) return;
  sel.addEventListener("change", () => {
    const key = sel.value;
    const paramMap = new Map((ALL_PARAM_DEFS || PARAM_DEFS).map((p) => [p.key, p]));
    const def = paramMap.get(key);
    const paramLabel = def ? def.label : key.toUpperCase();
    commitCertSide(sideKey, { paramKey: key, paramLabel });
    renderCertificateEditor();
  });
});

if (btnSaveCert) {
  btnSaveCert.addEventListener("click", () => {
    const cert = getSelectedCert();
    if (!cert) return;
    const inspPatch = {
      deviceModel: inspDeviceInput ? inspDeviceInput.value.trim() : "",
      certNumber: inspCertNoInput ? inspCertNoInput.value.trim() : "",
      validUntil: inspValidUntilInput ? inspValidUntilInput.value.trim() : "",
    };
    const calPatch = {
      deviceModel: calDeviceInput ? calDeviceInput.value.trim() : "",
      certNumber: calCertNoInput ? calCertNoInput.value.trim() : "",
      validUntil: calValidUntilInput ? calValidUntilInput.value.trim() : "",
    };
    cert.inspection = { ...(cert.inspection || {}), ...inspPatch };
    cert.calibration = { ...(cert.calibration || {}), ...calPatch };
    if (displayMode === "certificate" && activeCertificateId === cert.id) {
      syncPreview();
    }
    transport.updateConfig({
      certificateUpdate: { id: cert.id, inspection: inspPatch, calibration: calPatch },
    });
    showToast("Đã lưu thông tin chứng chỉ");
  });
}

function wireCertPdfUpload(a4Box, pickBtn, fileInput, clearBtn, sideKey) {
  if (a4Box && fileInput) {
    a4Box.addEventListener("click", (e) => {
      if (e.target.closest("button")) return;
      fileInput.click();
    });
  }
  if (pickBtn && fileInput) {
    pickBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      fileInput.click();
    });
    fileInput.addEventListener("change", () => {
      const file = fileInput.files && fileInput.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const pdfDataUrl = typeof reader.result === "string" ? reader.result : null;
        commitCertSide(sideKey, { pdfDataUrl, pdfName: file.name });
        renderCertificateEditor();
        showToast(`Đã tải ${file.name}`);
      };
      reader.readAsDataURL(file);
    });
  }
  if (clearBtn) {
    clearBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      if (fileInput) fileInput.value = "";
      commitCertSide(sideKey, { pdfDataUrl: null, pdfName: "" });
      renderCertificateEditor();
      showToast("Đã xóa file chứng chỉ");
    });
  }
}

[
  [inspVisibleCheck, "inspection", "Kiểm định"],
  [calVisibleCheck, "calibration", "Hiệu chuẩn"],
].forEach(([chk, sideKey, label]) => {
  if (!chk) return;
  chk.addEventListener("change", () => {
    const cert = getSelectedCert();
    if (!cert) return;
    commitCertSide(sideKey, { visible: chk.checked });
    renderCertificateEditor();
    showToast(`${chk.checked ? "Đã bật" : "Đã ẩn"} cột ${label}`);
  });
});

wireCertPdfUpload(inspA4Box, btnPickInspPdf, inspPdfFile, btnClearInspPdf, "inspection");
wireCertPdfUpload(calA4Box, btnPickCalPdf, calPdfFile, btnClearCalPdf, "calibration");

[
  [inspDeviceInput, "inspection", "deviceModel"],
  [inspCertNoInput, "inspection", "certNumber"],
  [inspValidUntilInput, "inspection", "validUntil"],
  [calDeviceInput, "calibration", "deviceModel"],
  [calCertNoInput, "calibration", "certNumber"],
  [calValidUntilInput, "calibration", "validUntil"],
].forEach(([inputEl, sideKey, fieldKey]) => {
  if (!inputEl) return;
  inputEl.addEventListener("change", () => {
    commitCertSide(sideKey, { [fieldKey]: inputEl.value.trim() });
  });
});

// --- Công cụ kiểm thử (phím tắt Ctrl+Shift+D) ---
function generateRandomMetrics() {
  const next = {};
  const list = ALL_PARAM_DEFS || PARAM_DEFS;
  for (const p of list) {
    next[p.key] = (p.min + Math.random() * (p.max - p.min)).toFixed(p.decimals);
  }
  // Bảo toàn vật lý: NOₓ quy đổi theo NO₂ = NO × (46/30) + NO₂ (luôn >= NO + NO₂)
  const noVal = Number(next.no);
  const no2Val = Number(next.no2);
  if (!Number.isNaN(noVal) && !Number.isNaN(no2Val)) {
    next.nox = (noVal * (46 / 30) + no2Val).toFixed(2);
  }
  return next;
}

function runSimTick() {
  const byStation = {};
  for (const s of stations) {
    if (s.enabled) {
      const m = generateRandomMetrics();
      s.metrics = m;
      byStation[s.id] = m;
    }
  }
  currentMetrics = { ...(byStation[activeStationId] || generateRandomMetrics()) };
  syncPreview();
  if (typeof transport.updateAllMetrics === "function") {
    transport.updateAllMetrics(byStation);
  } else {
    transport.updateMetrics(currentMetrics);
  }
  markUpdatedNow();
}

function toggleSimulation() {
  if (stopSimTimer) {
    stopSimTimer();
    stopSimTimer = null;
    btnSimulate.classList.remove("active");
    btnSimulate.textContent = "Giả lập dữ liệu";
    return;
  }
  btnSimulate.classList.add("active");
  btnSimulate.textContent = "Dừng giả lập";

  runSimTick();
  // Thời gian nhảy số ngầm mặc định 5 giây, độc lập với thời gian chuyển màn hình
  stopSimTimer = scheduleAlignedInterval(simIntervalSec, runSimTick);
}

btnSimulate.addEventListener("click", toggleSimulation);

window.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !settingsBackdrop.hidden) {
    closeSettings();
  } else if (e.ctrlKey && e.shiftKey && e.key.toUpperCase() === "D") {
    e.preventDefault();
    toggleSimulation();
  }
});

previewFrame.addEventListener("load", syncPreview);
new ResizeObserver(layoutPreview).observe(stageArea);

buildPresetOptions();
renderStationsGrid();
renderParamsGrid();
renderCertificateEditor();
transport.getInitState().then(applyState);
transport.onControlSync(applyState);
