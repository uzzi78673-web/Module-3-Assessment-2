const COLS = 10;
const ROWS = 10;
const TOTAL_PIECES = COLS * ROWS;
const PUZZLE_W = 600;
const PUZZLE_H = 600;
const PIECE_W = PUZZLE_W / COLS;
const PIECE_H = PUZZLE_H / ROWS;
const TAB_SIZE = Math.min(PIECE_W, PIECE_H) * 0.22;
const SNAP_DIST = 18;

const wrap = document.getElementById("board-wrap");
const canvas = document.getElementById("board-canvas");
const ctx = canvas.getContext("2d");
const snappedEl = document.getElementById("snapped-count");
const timerEl = document.getElementById("timer");
const previewBtn = document.getElementById("preview-btn");
const shuffleBtn = document.getElementById("shuffle-btn");
const winBanner = document.getElementById("win-banner");
const winSummary = document.getElementById("win-summary");
const playAgainBtn = document.getElementById("play-again-btn");

// Offscreen source artwork (Eiffel Tower at sunset)
const sourceCanvas = document.createElement("canvas");
sourceCanvas.width = PUZZLE_W;
sourceCanvas.height = PUZZLE_H;
const sctx = sourceCanvas.getContext("2d");

function drawEiffelArtwork() {
  // Sunset sky gradient
  const sky = sctx.createLinearGradient(0, 0, 0, PUZZLE_H * 0.78);
  sky.addColorStop(0, "#1e293b");
  sky.addColorStop(0.35, "#7c2d12");
  sky.addColorStop(0.7, "#ea580c");
  sky.addColorStop(1, "#fbbf24");
  sctx.fillStyle = sky;
  sctx.fillRect(0, 0, PUZZLE_W, PUZZLE_H);

  // Sun glow
  const sun = sctx.createRadialGradient(430, 340, 10, 430, 340, 170);
  sun.addColorStop(0, "rgba(254, 240, 138, 0.95)");
  sun.addColorStop(0.4, "rgba(251, 146, 60, 0.45)");
  sun.addColorStop(1, "rgba(251, 146, 60, 0)");
  sctx.fillStyle = sun;
  sctx.beginPath();
  sctx.arc(430, 340, 170, 0, Math.PI * 2);
  sctx.fill();

  // Seine river & park base
  sctx.fillStyle = "#1e3a5f";
  sctx.fillRect(0, PUZZLE_H * 0.76, PUZZLE_W, PUZZLE_H * 0.24);
  sctx.fillStyle = "#14532d";
  sctx.fillRect(0, PUZZLE_H * 0.72, PUZZLE_W, PUZZLE_H * 0.06);

  // Eiffel Tower silhouette & lattice details
  const cx = PUZZLE_W * 0.46;
  const topY = 65;
  const baseY = PUZZLE_H * 0.74;

  sctx.save();
  sctx.fillStyle = "#1c1917";
  sctx.strokeStyle = "#292524";
  sctx.lineWidth = 2;

  // Spire & antenna
  sctx.beginPath();
  sctx.moveTo(cx - 2, topY - 28);
  sctx.lineTo(cx + 2, topY - 28);
  sctx.lineTo(cx + 5, topY + 35);
  sctx.lineTo(cx - 5, topY + 35);
  sctx.closePath();
  sctx.fill();

  // Upper & middle tower body
  sctx.beginPath();
  sctx.moveTo(cx - 5, topY + 35);
  sctx.quadraticCurveTo(cx - 18, 210, cx - 44, 330);
  sctx.lineTo(cx + 44, 330);
  sctx.quadraticCurveTo(cx + 18, 210, cx + 5, topY + 35);
  sctx.closePath();
  sctx.fill();

  // Lower curved legs with arch cutout
  sctx.beginPath();
  sctx.moveTo(cx - 44, 330);
  sctx.quadraticCurveTo(cx - 72, 415, cx - 125, baseY);
  sctx.lineTo(cx - 68, baseY);
  sctx.quadraticCurveTo(cx - 42, 465, cx, 465);
  sctx.quadraticCurveTo(cx + 42, 465, cx + 68, baseY);
  sctx.lineTo(cx + 125, baseY);
  sctx.quadraticCurveTo(cx + 72, 415, cx + 44, 330);
  sctx.closePath();
  sctx.fill();

  // Observation decks
  sctx.fillStyle = "#0c0a09";
  sctx.fillRect(cx - 14, topY + 32, 28, 7);
  sctx.fillRect(cx - 52, 326, 104, 8);
  sctx.fillRect(cx - 88, 432, 176, 7);

  // Warm tower lights
  sctx.fillStyle = "#fde047";
  for (let y = topY + 45; y < baseY - 12; y += 22) {
    sctx.fillRect(cx - 1, y, 2, 4);
  }
  sctx.restore();
}

drawEiffelArtwork();

// Edge shape matrix: top, right, bottom, left -> 1 (tab), -1 (blank), 0 (flat border)
let edges = [];
function generateEdges() {
  edges = Array.from({ length: ROWS }, () =>
    Array.from({ length: COLS }, () => ({ top: 0, right: 0, bottom: 0, left: 0 }))
  );
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      edges[r][c].top = r === 0 ? 0 : -edges[r - 1][c].bottom;
      edges[r][c].left = c === 0 ? 0 : -edges[r][c - 1].right;
      edges[r][c].right = c === COLS - 1 ? 0 : (Math.random() < 0.5 ? 1 : -1);
      edges[r][c].bottom = r === ROWS - 1 ? 0 : (Math.random() < 0.5 ? 1 : -1);
    }
  }
}

function tracePiecePath(pctx, edge, pad) {
  const x0 = pad;
  const y0 = pad;
  const w = PIECE_W;
  const h = PIECE_H;
  const t = TAB_SIZE;

  pctx.beginPath();
  pctx.moveTo(x0, y0);

  // Top edge
  if (edge.top === 0) {
    pctx.lineTo(x0 + w, y0);
  } else {
    const dir = -edge.top;
    pctx.lineTo(x0 + w * 0.35, y0);
    pctx.bezierCurveTo(x0 + w * 0.35, y0 + dir * t * 0.8, x0 + w * 0.65, y0 + dir * t * 0.8, x0 + w * 0.65, y0);
    pctx.lineTo(x0 + w, y0);
  }

  // Right edge
  if (edge.right === 0) {
    pctx.lineTo(x0 + w, y0 + h);
  } else {
    const dir = edge.right;
    pctx.lineTo(x0 + w, y0 + h * 0.35);
    pctx.bezierCurveTo(x0 + w + dir * t * 0.8, y0 + h * 0.35, x0 + w + dir * t * 0.8, y0 + h * 0.65, x0 + w, y0 + h * 0.65);
    pctx.lineTo(x0 + w, y0 + h);
  }

  // Bottom edge
  if (edge.bottom === 0) {
    pctx.lineTo(x0, y0 + h);
  } else {
    const dir = edge.bottom;
    pctx.lineTo(x0 + w * 0.65, y0 + h);
    pctx.bezierCurveTo(x0 + w * 0.65, y0 + h + dir * t * 0.8, x0 + w * 0.35, y0 + h + dir * t * 0.8, x0 + w * 0.35, y0 + h);
    pctx.lineTo(x0, y0 + h);
  }

  // Left edge
  if (edge.left === 0) {
    pctx.lineTo(x0, y0);
  } else {
    const dir = -edge.left;
    pctx.lineTo(x0, y0 + h * 0.65);
    pctx.bezierCurveTo(x0 + dir * t * 0.8, y0 + h * 0.65, x0 + dir * t * 0.8, y0 + h * 0.35, x0, y0 + h * 0.35);
    pctx.lineTo(x0, y0);
  }

  pctx.closePath();
}

let pieces = [];
let boardOrigin = { x: 60, y: 50 };
let showHint = false;
let activePiece = null;
let dragOffset = { x: 0, y: 0 };
let startTime = Date.now();
let timerInterval = null;

function buildPieces() {
  generateEdges();
  pieces = [];
  const pad = Math.ceil(TAB_SIZE + 4);

  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const pCanvas = document.createElement("canvas");
      pCanvas.width = PIECE_W + pad * 2;
      pCanvas.height = PIECE_H + pad * 2;
      const pctx = pCanvas.getContext("2d");

      pctx.save();
      tracePiecePath(pctx, edges[r][c], pad);
      pctx.clip();
      pctx.drawImage(
        sourceCanvas,
        c * PIECE_W - pad,
        r * PIECE_H - pad,
        PIECE_W + pad * 2,
        PIECE_H + pad * 2,
        0,
        0,
        PIECE_W + pad * 2,
        PIECE_H + pad * 2
      );
      pctx.restore();

      pctx.save();
      tracePiecePath(pctx, edges[r][c], pad);
      pctx.strokeStyle = "rgba(15, 23, 42, 0.7)";
      pctx.lineWidth = 1.5;
      pctx.stroke();
      pctx.restore();

      pieces.push({
        id: r * COLS + c,
        r,
        c,
        pad,
        canvas: pCanvas,
        x: 0,
        y: 0,
        snapped: false
      });
    }
  }
  scatterPieces();
}

function scatterPieces() {
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  boardOrigin.x = Math.max(24, Math.floor((w - PUZZLE_W) * 0.22));
  boardOrigin.y = Math.max(24, Math.floor((h - PUZZLE_H) / 2));

  pieces.forEach((p) => {
    p.snapped = false;
    const scatterLeft = boardOrigin.x + PUZZLE_W + 24;
    const maxX = Math.max(scatterLeft + 20, w - PIECE_W - 24);
    const maxY = Math.max(24, h - PIECE_H - 24);
    p.x = scatterLeft + Math.random() * Math.max(10, maxX - scatterLeft) - p.pad;
    p.y = 24 + Math.random() * Math.max(10, maxY - 24) - p.pad;
  });

  winBanner.classList.remove("show");
  updateSnappedCount();
  startTime = Date.now();
}

function resizeCanvas() {
  const dpr = window.devicePixelRatio || 1;
  const rect = wrap.getBoundingClientRect();
  canvas.width = rect.width * dpr;
  canvas.height = rect.height * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function updateSnappedCount() {
  const count = pieces.filter((p) => p.snapped).length;
  snappedEl.textContent = count;
  if (count === TOTAL_PIECES) {
    winSummary.textContent = `Completed in ${timerEl.textContent}.`;
    winBanner.classList.add("show");
  }
}

function render() {
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  ctx.clearRect(0, 0, w, h);

  // Target board outline
  ctx.save();
  ctx.strokeStyle = "#475569";
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 6]);
  ctx.strokeRect(boardOrigin.x, boardOrigin.y, PUZZLE_W, PUZZLE_H);

  if (showHint) {
    ctx.globalAlpha = 0.28;
    ctx.drawImage(sourceCanvas, boardOrigin.x, boardOrigin.y, PUZZLE_W, PUZZLE_H);
  }
  ctx.restore();

  // Draw snapped pieces first, then loose pieces
  for (const p of pieces) {
    if (p.snapped) ctx.drawImage(p.canvas, p.x, p.y);
  }
  for (const p of pieces) {
    if (!p.snapped && p !== activePiece) ctx.drawImage(p.canvas, p.x, p.y);
  }
  if (activePiece) {
    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,0.6)";
    ctx.shadowBlur = 12;
    ctx.drawImage(activePiece.canvas, activePiece.x, activePiece.y);
    ctx.restore();
  }
}

function getPointerPos(e) {
  const rect = canvas.getBoundingClientRect();
  const clientX = e.touches ? e.touches[0].clientX : e.clientX;
  const clientY = e.touches ? e.touches[0].clientY : e.clientY;
  return { x: clientX - rect.left, y: clientY - rect.top };
}

function onPointerDown(e) {
  if (winBanner.classList.contains("show")) return;
  const pt = getPointerPos(e);
  for (let i = pieces.length - 1; i >= 0; i--) {
    const p = pieces[i];
    if (p.snapped) continue;
    const left = p.x + p.pad;
    const top = p.y + p.pad;
    if (pt.x >= left && pt.x <= left + PIECE_W && pt.y >= top && pt.y <= top + PIECE_H) {
      activePiece = p;
      pieces.splice(i, 1);
      pieces.push(p);
      dragOffset.x = pt.x - p.x;
      dragOffset.y = pt.y - p.y;
      break;
    }
  }
}

function onPointerMove(e) {
  if (!activePiece) return;
  const pt = getPointerPos(e);
  activePiece.x = pt.x - dragOffset.x;
  activePiece.y = pt.y - dragOffset.y;
}

function onPointerUp() {
  if (!activePiece) return;
  const targetX = boardOrigin.x + activePiece.c * PIECE_W - activePiece.pad;
  const targetY = boardOrigin.y + activePiece.r * PIECE_H - activePiece.pad;
  const dist = Math.hypot(activePiece.x - targetX, activePiece.y - targetY);
  if (dist <= SNAP_DIST) {
    activePiece.x = targetX;
    activePiece.y = targetY;
    activePiece.snapped = true;
    updateSnappedCount();
  }
  activePiece = null;
}

canvas.addEventListener("mousedown", onPointerDown);
window.addEventListener("mousemove", onPointerMove);
window.addEventListener("mouseup", onPointerUp);
canvas.addEventListener("touchstart", onPointerDown, { passive: true });
window.addEventListener("touchmove", onPointerMove, { passive: true });
window.addEventListener("touchend", onPointerUp);

previewBtn.addEventListener("click", () => {
  showHint = !showHint;
  previewBtn.textContent = showHint ? "Hide Hint" : "Toggle Hint";
});
shuffleBtn.addEventListener("click", scatterPieces);
playAgainBtn.addEventListener("click", scatterPieces);
window.addEventListener("resize", resizeCanvas);

resizeCanvas();
buildPieces();

timerInterval = setInterval(() => {
  if (winBanner.classList.contains("show")) return;
  const sec = Math.floor((Date.now() - startTime) / 1000);
  const mm = String(Math.floor(sec / 60)).padStart(2, "0");
  const ss = String(sec % 60).padStart(2, "0");
  timerEl.textContent = `${mm}:${ss}`;
}, 1000);

(function loop() {
  render();
  requestAnimationFrame(loop);
})();
