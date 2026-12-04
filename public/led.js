const ledStage = document.getElementById("ledStage");
const headerLogoImg = document.getElementById("headerLogoImg");
const headerLogoText = document.getElementById("headerLogoText");
const ledStationName = document.getElementById("ledStationName");
const ledClock = document.getElementById("ledClock");
const ledDate = document.getElementById("ledDate");

const metricsSection = document.getElementById("metricsSection");
const waterMetricsSection = document.getElementById("waterMetricsSection");
const certificateSection = document.getElementById("certificateSection");

const PARAM_MAP = new Map(
  (
    (window.BIWASE_CONSTANTS &&
      (window.BIWASE_CONSTANTS.ALL_PARAM_DEFS || window.BIWASE_CONSTANTS.PARAM_DEFS)) ||
    []
  ).map((p) => [p.key, p])
);

const urlBoardParam = new URLSearchParams(window.location.search).get("board");
let activeBoardType = urlBoardParam === "water" || urlBoardParam === "gas" ? urlBoardParam : "gas";

const HEADER_FIT_SELECTORS = [
  ".title-line-1",
  ".title-line-2",
  ".title-line-3",
  ".station-name",
];

const pdfBlobCache = new Map();

function getCachedPdfUrl(dataUrl) {
  if (!dataUrl || !dataUrl.startsWith("data:application/pdf")) return "";
  if (pdfBlobCache.has(dataUrl)) return pdfBlobCache.get(dataUrl);
  try {
    const commaIdx = dataUrl.indexOf(",");
    if (commaIdx < 0) return dataUrl;
    const base64 = dataUrl.slice(commaIdx + 1);
    const bin = atob(base64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      bytes[i] = bin.charCodeAt(i);
    }
    const blobUrl = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
    pdfBlobCache.set(dataUrl, blobUrl);
    return blobUrl;
  } catch (_) {
    return dataUrl;
  }
}

/**
 * Tính cỡ chữ vừa khít khung chứa (làm tròn số nguyên px để nét chữ khớp lưới LED).
 * Tránh xóa fontSize liên tục khi giá trị đã vừa khung để không gây giật màn hình.
 * @param {HTMLElement} el
 * @returns {number | null}
 */
function measureFitSize(el, forceReset = false) {
  if (!el || el.clientWidth <= 0 || el.clientHeight <= 0) return null;
  if (forceReset) el.style.fontSize = "";
  const computed = parseFloat(window.getComputedStyle(el).fontSize);
  if (!computed || Number.isNaN(computed)) return null;

  const availableW = Math.max(10, el.clientWidth - 16);
  const availableH = Math.max(10, el.clientHeight - 6);
  const overflowX = el.scrollWidth > availableW;
  const overflowY = el.scrollHeight > availableH;

  if (!overflowX && !overflowY) return Math.floor(computed);

  const ratioX = overflowX ? availableW / el.scrollWidth : 1;
  const ratioY = overflowY ? availableH / el.scrollHeight : 1;
  return Math.max(8, Math.floor(computed * Math.min(ratioX, ratioY) * 0.96));
}

function fitCardValues(cardSelector) {
  const valEls = Array.from(
    document.querySelectorAll(`${cardSelector} .metric-col:not(.hidden-col) .metric-val`)
  );
  if (valEls.length === 0) return;

  // Chỉ tính lại nếu có ô bị tràn hoặc chưa có cỡ chữ đồng nhất
  const anyOverflow = valEls.some(
    (el) => el.clientWidth > 0 && (el.scrollWidth > el.clientWidth - 16 || el.scrollHeight > el.clientHeight - 6)
  );
  if (!anyOverflow && valEls.every((el) => !el.style.fontSize)) return;

  let uniformSize = Infinity;
  for (const el of valEls) {
    const size = measureFitSize(el, anyOverflow);
    if (size !== null && size < uniformSize) {
      uniformSize = size;
    }
  }
  if (Number.isFinite(uniformSize)) {
    const px = `${uniformSize}px`;
    for (const el of valEls) {
      if (el.style.fontSize !== px) el.style.fontSize = px;
    }
  }
}

let headerFitted = false;
function fitAllText() {
  if (!headerFitted) {
    for (const selector of HEADER_FIT_SELECTORS) {
      document.querySelectorAll(selector).forEach((el) => {
        const size = measureFitSize(el, true);
        if (size !== null) el.style.fontSize = `${size}px`;
      });
    }
    headerFitted = true;
  }

  // Đồng nhất cỡ chữ cho các giá trị trên giao diện đang hiển thị
  fitCardValues(activeBoardType === "water" ? ".metrics-section-water" : ".metrics-section");
}

function applyMetrics(metrics) {
  if (!metrics) return;
  for (const [key, val] of Object.entries(metrics)) {
    const el = document.querySelector(`[data-param="${key}"]`);
    if (!el) continue;

    const isEmpty = val === null || val === undefined || val === "" || val === "—";
    // Dùng dấu trừ thật (−) thay cho gạch ngang ngắn (-); mất dữ liệu dùng ---
    const text = isEmpty ? "---" : String(val).replace(/^-/, "\u2212");

    const colEl = el.closest(".metric-col");

    el.classList.remove("empty", "warn", "alert");
    if (colEl) colEl.classList.remove("state-warn", "state-alert");

    if (isEmpty) {
      el.classList.add("empty");
    } else {
      const num = Number(val);
      const def = PARAM_MAP.get(key);
      if (def && !Number.isNaN(num)) {
        if (typeof def.limit === "number" && num >= def.limit) {
          el.classList.add("alert");
          if (colEl) colEl.classList.add("state-alert");
        } else if (typeof def.warn === "number" && num >= def.warn) {
          el.classList.add("warn");
          if (colEl) colEl.classList.add("state-warn");
        }
      }
    }

    if (el.textContent !== text) {
      el.textContent = text;
    }
  }
  requestAnimationFrame(fitAllText);
}

function getLayoutTier(stageHeight) {
  if (stageHeight >= 300) return "tier-l";
  if (stageHeight >= 160) return "tier-m";
  return "tier-s";
}

let lastLogoDataUrl;
function applyLogo(logoDataUrl) {
  const normalized = logoDataUrl || null;
  if (normalized === lastLogoDataUrl) return;
  lastLogoDataUrl = normalized;
  const box = document.getElementById("headerLogoBox");
  if (normalized) {
    headerLogoImg.src = normalized;
    headerLogoImg.hidden = false;
    headerLogoText.hidden = true;
    if (box) box.classList.add("has-logo");
  } else {
    headerLogoImg.removeAttribute("src");
    headerLogoImg.hidden = true;
    headerLogoText.hidden = false;
    if (box) box.classList.remove("has-logo");
  }
}

function applyVisibleParams() {
  // Màn hình LED cố định 5 chỉ số: SO₂, CO, NO, NO₂ (2×2) và O₂ (dải ngang dưới)
}

function applyBrightness(brightness, autoBrightness) {
  let pct = typeof brightness === "number" ? brightness : 100;
  if (autoBrightness) {
    const hour = new Date().getHours();
    // Outdoor 5000 cd/m²: ban ngày (06:00–17:59): 100%, ban đêm (18:00–05:59): 25% chống chói
    pct = hour >= 6 && hour < 18 ? 100 : 25;
  }
  pct = Math.min(100, Math.max(10, pct));
  ledStage.style.filter = pct >= 100 ? "" : `brightness(${pct}%)`;
}

let lastAutoBrightness = false;
let lastBrightness = 100;

const certPdfIframePool = new Map(); // key: `${prefix}::${dataUrl}` -> HTMLIFrameElement

function ensurePooledPdfIframe(prefix, a4Frame, dataUrl) {
  if (!a4Frame || !dataUrl || !dataUrl.startsWith("data:application/pdf")) return null;
  const key = `${prefix}::${dataUrl}`;
  if (certPdfIframePool.has(key)) return certPdfIframePool.get(key);

  const iframe = document.createElement("iframe");
  iframe.className = "cert-pdf-frame is-cached-hidden";
  iframe.title = prefix === "insp" ? "PDF Kiểm định" : "PDF Hiệu chuẩn";
  iframe.src = `${getCachedPdfUrl(dataUrl)}#toolbar=0&navpanes=0&scrollbar=0&view=Fit`;
  a4Frame.appendChild(iframe);
  certPdfIframePool.set(key, iframe);
  return iframe;
}

function prewarmCertificatePdfs(certificates) {
  if (!Array.isArray(certificates)) return;
  const inspFrame = document.querySelector("#certInspectionCard .cert-a4-frame");
  const calFrame = document.querySelector("#certCalibrationCard .cert-a4-frame");
  for (const cert of certificates) {
    if (cert.inspection && cert.inspection.visible !== false && cert.inspection.pdfDataUrl) {
      ensurePooledPdfIframe("insp", inspFrame, cert.inspection.pdfDataUrl);
    }
    if (cert.calibration && cert.calibration.visible !== false && cert.calibration.pdfDataUrl) {
      ensurePooledPdfIframe("cal", calFrame, cert.calibration.pdfDataUrl);
    }
  }
}

function renderCertSide(prefix, paramLabel, sideData) {
  const staticPdfFrame = document.getElementById(`${prefix}PdfFrame`);
  const a4Frame = staticPdfFrame ? staticPdfFrame.parentElement : null;
  const imgFrame = document.getElementById(`${prefix}ImgFrame`);
  const placeholder = document.getElementById(`${prefix}Placeholder`);
  const devLabel = document.getElementById(`${prefix}DeviceLabel`);
  const devLabelZh = document.getElementById(`${prefix}DeviceLabelZh`);
  const devVal = document.getElementById(`${prefix}DeviceVal`);
  const certNoVal = document.getElementById(`${prefix}CertNoVal`);
  const validUntilVal = document.getElementById(`${prefix}ValidUntilVal`);

  const pName = paramLabel || "---";
  if (devLabel) devLabel.textContent = `Thiết bị đo ${pName}`;
  if (devLabelZh) devLabelZh.textContent = `測量設備：${pName}`;

  const data = sideData || {};
  const setText = (el, val) => {
    if (!el) return;
    const text = (val || "").trim();
    el.textContent = text || "Chưa nhập";
    el.classList.toggle("empty", !text);
  };

  setText(devVal, data.deviceModel);
  setText(certNoVal, data.certNumber);
  setText(validUntilVal, data.validUntil);

  const dataUrl = data.pdfDataUrl || "";
  const isPdf = dataUrl.startsWith("data:application/pdf");
  const isImg = dataUrl.startsWith("data:image/");

  if (staticPdfFrame) staticPdfFrame.hidden = true;

  // Bật đúng iframe PDF đã render sẵn trong pool, ẩn các iframe khác bằng opacity
  const activePooled = isPdf ? ensurePooledPdfIframe(prefix, a4Frame, dataUrl) : null;
  for (const [k, ifr] of certPdfIframePool.entries()) {
    if (!k.startsWith(`${prefix}::`)) continue;
    const isMatch = ifr === activePooled;
    ifr.classList.toggle("is-cached-active", isMatch);
    ifr.classList.toggle("is-cached-hidden", !isMatch);
  }

  if (imgFrame) {
    if (isImg) {
      if (imgFrame.src !== dataUrl) imgFrame.src = dataUrl;
      imgFrame.hidden = false;
    } else {
      imgFrame.hidden = true;
      imgFrame.removeAttribute("src");
    }
  }

  if (placeholder) {
    placeholder.hidden = isPdf || isImg;
  }
}

function applyCertificate(cert, pairedCalCert) {
  if (!cert) return;
  const calSource = pairedCalCert || cert;
  const certStationBanner = document.getElementById("certStationBanner");
  if (certStationBanner) {
    certStationBanner.textContent = cert.stationLabel || `TRẠM ${cert.stationId}`;
  }
  const inspCard = document.getElementById("certInspectionCard");
  const calCard = document.getElementById("certCalibrationCard");
  const inspVisible = !cert.inspection || cert.inspection.visible !== false;
  const calVisible = !calSource.calibration || calSource.calibration.visible !== false;

  if (inspCard) inspCard.hidden = !inspVisible;
  if (calCard) calCard.hidden = !calVisible;
  if (certificateSection) {
    certificateSection.classList.toggle("single-cert", inspVisible !== calVisible);
  }

  const inspLabel = (cert.inspection && cert.inspection.paramLabel) || cert.paramLabel || "---";
  const calLabel = (calSource.calibration && calSource.calibration.paramLabel) || calSource.paramLabel || "---";
  renderCertSide("insp", inspLabel, cert.inspection);
  renderCertSide("cal", calLabel, calSource.calibration);
}

function applyBoardType(boardType, displayMode) {
  if (urlBoardParam === "water" || urlBoardParam === "gas") {
    activeBoardType = urlBoardParam;
  } else if (boardType === "water" || boardType === "gas") {
    activeBoardType = boardType;
  }
  const isCert = displayMode === "certificate" && !urlBoardParam;
  if (metricsSection) metricsSection.hidden = isCert || activeBoardType !== "gas";
  if (waterMetricsSection) waterMetricsSection.hidden = isCert || activeBoardType !== "water";
  if (certificateSection) {
    certificateSection.hidden = false;
    certificateSection.classList.toggle("is-inactive", !isCert);
  }
}

let lastStageW = null;
let lastStageH = null;

function applyLedState(state) {
  if (!state) return;
  const w = state.stageWidth || 1560;
  const h = state.stageHeight || 936;
  if (w !== lastStageW || h !== lastStageH) {
    lastStageW = w;
    lastStageH = h;
    headerFitted = false;
    // Khóa cứng 1:1 pixel — không bao giờ scale (scale làm nhòe chữ trên LED)
    ledStage.style.width = `${w}px`;
    ledStage.style.height = `${h}px`;
    ledStage.style.transform = "none";
    ledStage.classList.remove("tier-l", "tier-m", "tier-s");
    ledStage.classList.add(getLayoutTier(h));
  }

  applyBoardType(state.boardType, state.displayMode);

  lastBrightness = typeof state.brightness === "number" ? state.brightness : 100;
  lastAutoBrightness = Boolean(state.autoBrightness);
  applyBrightness(lastBrightness, lastAutoBrightness);

  if (ledStationName) {
    let nextLabel = "";
    if (state.displayMode === "certificate" && state.activeCertificate) {
      const c = state.activeCertificate;
      nextLabel = `${c.stationLabel} · CHỨNG CHỈ (TRANG ${c.pageNumber || 1})`;
    } else if (state.stationLabel) {
      nextLabel = state.stationLabel;
    }
    if (nextLabel && ledStationName.textContent !== nextLabel) {
      ledStationName.textContent = nextLabel;
      const sz = measureFitSize(ledStationName, true);
      if (sz !== null) ledStationName.style.fontSize = `${sz}px`;
    }
  }

  applyLogo(state.logoDataUrl);
  applyVisibleParams(state.visibleParams);
  if (Array.isArray(state.certificates)) {
    prewarmCertificatePdfs(state.certificates);
  }
  if (state.displayMode === "certificate" && state.activeCertificate) {
    applyCertificate(state.activeCertificate, state.activeCalibrationCert);
  }
  applyMetrics(state.metrics);
}

function updateClock() {
  if (!ledClock || !ledDate) return;
  const now = new Date();
  ledClock.textContent = now.toLocaleTimeString("vi-VN", { hour12: false });
  ledDate.textContent = now.toLocaleDateString("vi-VN");
}

function startAlignedClock() {
  updateClock();
  const delay = (1000 - (Date.now() % 1000)) + 10;
  setTimeout(() => {
    startAlignedClock();
  }, delay);
}

startAlignedClock();

setInterval(() => {
  if (lastAutoBrightness) {
    applyBrightness(lastBrightness, true);
  }
}, 60000);

const isEmbeddedPreview = window.self !== window.top;

if (!isEmbeddedPreview && window.ledTransport) {
  window.ledTransport.onLedStateUpdate(applyLedState);
  window.ledTransport.onLedMetricsUpdate(applyMetrics);
}

// Trên bản Web (tab trình chiếu độc lập), nhấp đúp chuột để bật/tắt Fullscreen
if (!isEmbeddedPreview && !window.ledApp) {
  document.addEventListener("dblclick", () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    } else {
      document.exitFullscreen().catch(() => {});
    }
  });
}

// Nhận dữ liệu khi được nhúng làm khung Xem trước trong Control Window
window.addEventListener("message", (event) => {
  const msg = event.data;
  if (!msg || typeof msg !== "object") return;
  if (msg.type === "preview-state") applyLedState(msg.payload);
  if (msg.type === "preview-metrics") applyMetrics(msg.payload);
});

if (document.fonts && document.fonts.ready) {
  document.fonts.ready.then(fitAllText);
}
