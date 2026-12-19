// drawing the webcam punch card (pages/PunchCard.jsx).
// a picture becomes a grid of holes: dark spots get punched out, light
// spots keep their printed digit, like an old IBM punch card (with more,
// smaller holes than the real 80 × 12, so faces come through).
// the canvas is cleared where it's punched, so a downloaded png has real
// see-through holes.

export const COLS = 160; // a real card has 80; twice as many for detail
export const ROWS = 80; // a real one has 12

// the card's size in canvas pixels (a real card is 7⅜" × 3¼"). big, so
// the tiny printing stays sharp in the download
export const WIDTH = 3200;
export const HEIGHT = Math.round(WIDTH / (7.375 / 3.25));
const S = WIDTH / 1600; // everything below was sized for a 1600-wide card
const CUT = 60 * S; // the cut-off top-left corner
const MARGIN_X = 40 * S;
const TOP = 78 * S; // room for the heading + column numbers
const BOTTOM = 34 * S;
const CREDIT = "made by @luvlycomputer"; // bottom right of every card
const CELL_W = (WIDTH - MARGIN_X * 2) / COLS;
const CELL_H = (HEIGHT - TOP - BOTTOM) / ROWS;

// bayer (ordered) dither: spreads the threshold so soft shading turns
// into a pattern of holes instead of flat blobs. built by doubling the
// 2×2 pattern until it's `size` wide (8, 16, 32, 64...):
//   each cell v becomes [4v, 4v+2]
//                       [4v+3, 4v+1]
// then scaled to -0.5..0.5 (size × size steps of shading)
const bayerCache = {};
function bayer(size) {
  if (bayerCache[size]) return bayerCache[size];
  let m = [[0]];
  while (m.length < size) {
    const n = m.length;
    const next = Array.from({ length: n * 2 }, () => new Array(n * 2));
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const v = m[y][x] * 4;
        next[y][x] = v;
        next[y][x + n] = v + 2;
        next[y + n][x] = v + 3;
        next[y + n][x + n] = v + 1;
      }
    }
    m = next;
  }
  const cells = size * size;
  bayerCache[size] = m.flat().map((v) => (v + 0.5) / cells - 0.5);
  return bayerCache[size];
}

const SHARPEN = 0.9; // how much edges get boosted before punching
const CLIP = 0.02; // contrast: ignore the darkest + lightest 2% of spots

let sampler = null; // canvases reused for shrinking each frame
let half = null;

// a video frame or image -> { lum, rgb } for the ROWS×COLS spots:
// brightness (0 dark .. 1 light) and each spot's real color (for holes
// that show the picture's own pixels).
// the steps that keep detail at only 160×80 holes:
//   1. crop to the card's shape (zoom crops in more, toward the middle)
//   2. shrink by halves, so every pixel counts (one big jump skips most
//      of them and comes out noisy)
//   3. sharpen edges, so eyes, brows and outlines survive
//   4. stretch the contrast, ignoring a few extreme spots (a bright window
//      shouldn't wash out a face)
export function sample(source, sourceW, sourceH, mirror, zoom = 1) {
  if (!sampler) {
    sampler = document.createElement("canvas");
    half = document.createElement("canvas");
  }

  // 1. crop to the grid's real shape (the cells aren't square), then zoom
  const want = (COLS * CELL_W) / (ROWS * CELL_H);
  let sw = sourceW;
  let sh = sourceW / want;
  if (sh > sourceH) {
    sh = sourceH;
    sw = sourceH * want;
  }
  sw /= zoom;
  sh /= zoom;
  const sx = (sourceW - sw) / 2;
  const sy = (sourceH - sh) / 2;

  // 2. shrink by halves until one more step reaches the grid size
  let w = Math.round(sw);
  let h = Math.round(sh);
  half.width = w;
  half.height = h;
  let hctx = half.getContext("2d");
  hctx.imageSmoothingQuality = "high";
  hctx.drawImage(source, sx, sy, sw, sh, 0, 0, w, h);
  while (w / 2 > COLS * 1.5) {
    const nw = Math.round(w / 2);
    const nh = Math.round(h / 2);
    hctx.drawImage(half, 0, 0, w, h, 0, 0, nw, nh);
    w = nw;
    h = nh;
  }
  sampler.width = COLS;
  sampler.height = ROWS;
  const ctx = sampler.getContext("2d", { willReadFrequently: true });
  ctx.imageSmoothingQuality = "high";
  ctx.save();
  if (mirror) {
    ctx.translate(COLS, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(half, 0, 0, w, h, 0, 0, COLS, ROWS);
  ctx.restore();

  const { data } = ctx.getImageData(0, 0, COLS, ROWS);
  const raw = new Float32Array(COLS * ROWS);
  for (let i = 0; i < raw.length; i++) {
    raw[i] =
      (0.2126 * data[i * 4] +
        0.7152 * data[i * 4 + 1] +
        0.0722 * data[i * 4 + 2]) /
      255;
  }

  // 3. sharpen: push each spot away from the average of its neighbors
  const lum = new Float32Array(raw.length);
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      let sum = 0;
      let n = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const yy = y + dy;
          const xx = x + dx;
          if (yy < 0 || yy >= ROWS || xx < 0 || xx >= COLS) continue;
          sum += raw[yy * COLS + xx];
          n++;
        }
      }
      const i = y * COLS + x;
      lum[i] = raw[i] + SHARPEN * (raw[i] - sum / n);
    }
  }

  // 4. stretch the contrast between the 2% and 98% points
  const sorted = Float32Array.from(lum).sort();
  const lo = sorted[Math.floor(sorted.length * CLIP)];
  const hi = sorted[Math.ceil(sorted.length * (1 - CLIP)) - 1];
  const range = Math.max(hi - lo, 0.05);
  for (let i = 0; i < lum.length; i++) {
    lum[i] = Math.min(Math.max((lum[i] - lo) / range, 0), 1);
  }
  return { lum, rgb: data };
}

// brightness values -> which spots get punched (true = hole)
// brightness values -> which spots get punched (true = hole).
// dither: the bayer size (8, 16, 32, 64), or 0 for none
export function punch(
  { lum },
  { threshold = 0.5, dither = 32, invert = false },
) {
  const pattern = dither ? bayer(dither) : null;
  const holes = new Array(lum.length);
  for (let i = 0; i < lum.length; i++) {
    const x = i % COLS;
    const y = Math.floor(i / COLS);
    const t = pattern
      ? threshold + pattern[(y % dither) * dither + (x % dither)] * 0.6
      : threshold;
    const dark = lum[i] < t;
    holes[i] = invert ? !dark : dark;
  }
  return holes;
}

// the blank card (paper + all its printing) is drawn once and reused, so
// the live card only has to cut holes each frame
let blank = null;
let blankKey = "";

function drawBlank({ paper, ink, label, date }) {
  const key = [paper, ink, label, date].join("|");
  if (blank && blankKey === key) return blank;
  blank = blank || document.createElement("canvas");
  blankKey = key;
  blank.width = WIDTH;
  blank.height = HEIGHT;
  const ctx = blank.getContext("2d");

  // the paper, with its corner cut off
  ctx.fillStyle = paper;
  ctx.beginPath();
  ctx.moveTo(CUT, 0);
  ctx.lineTo(WIDTH, 0);
  ctx.lineTo(WIDTH, HEIGHT);
  ctx.lineTo(0, HEIGHT);
  ctx.lineTo(0, CUT);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = ink;
  ctx.textBaseline = "middle";

  // heading along the top
  ctx.font = `600 ${20 * S}px "Roboto Mono", monospace`;
  ctx.textAlign = "left";
  ctx.fillText(label, CUT + 16 * S, 26 * S);
  ctx.textAlign = "right";
  ctx.fillText(date, WIDTH - MARGIN_X, 26 * S);

  // the credit, bottom right
  ctx.font = `500 ${15 * S}px "Roboto Mono", monospace`;
  ctx.fillText(CREDIT, WIDTH - MARGIN_X, HEIGHT - BOTTOM / 2);

  // column numbers above the grid, like a real card
  ctx.textAlign = "center";
  ctx.font = `500 ${Math.round(CELL_W * 0.5)}px "Roboto Mono", monospace`;
  for (let c = 0; c < COLS; c++) {
    ctx.fillText(String(c + 1), MARGIN_X + (c + 0.5) * CELL_W, TOP - 14 * S);
  }

  // a printed digit in every spot (rows count 0-9 down the card)
  ctx.font = `500 ${Math.round(CELL_H * 0.6)}px "Roboto Mono", monospace`;
  ctx.globalAlpha = 0.55;
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const cx = MARGIN_X + (c + 0.5) * CELL_W;
      const cy = TOP + (r + 0.5) * CELL_H;
      ctx.fillText(String(r % 10), cx, cy + 1);
    }
  }
  ctx.globalAlpha = 1;
  return blank;
}

// what goes in a hole, from the "holes" setting:
//   clear  see-through (a real hole)
//   color  filled with one color (holeColor)
//   photo  filled with that spot's real color from the picture
function holeFill(i, { hole, holeColor, rgb }) {
  if (hole === "color") return holeColor;
  if (hole === "photo" && rgb)
    return `rgb(${rgb[i * 4]},${rgb[i * 4 + 1]},${rgb[i * 4 + 2]})`;
  return null; // see-through
}

// the whole card: the blank card, then the holes cut out (or filled).
// holes = null draws a blank (unpunched) card
export function drawCard(canvas, holes, options) {
  if (canvas.width !== WIDTH) canvas.width = WIDTH;
  if (canvas.height !== HEIGHT) canvas.height = HEIGHT;
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, WIDTH, HEIGHT);
  ctx.drawImage(drawBlank(options), 0, 0);
  if (!holes) return;

  const holeW = CELL_W * 0.6;
  const holeH = CELL_H * 0.8;
  for (let i = 0; i < holes.length; i++) {
    if (!holes[i]) continue;
    const x = MARGIN_X + ((i % COLS) + 0.5) * CELL_W - holeW / 2;
    const y = TOP + (Math.floor(i / COLS) + 0.5) * CELL_H - holeH / 2;
    ctx.clearRect(x, y, holeW, holeH);
    const fill = holeFill(i, options);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fillRect(x, y, holeW, holeH);
    }
  }
}

// the same card as a vector (svg): the card is one shape, its outline with
// the corner cut off and every hole cut out of it (fill-rule evenodd), so
// the holes and corner are real openings, not white or black boxes.
// the printing is real text. sized to a real punch card (7⅜" × 3¼"), so it
// prints at actual size.
const esc = (t) =>
  String(t).replace(
    /[&<>"]/g,
    (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch],
  );
const num = (n) => Math.round(n * 10) / 10;

export function cardSvg(holes, options) {
  const { paper, ink, label, date } = options;
  const holeW = num(CELL_W * 0.6);
  const holeH = num(CELL_H * 0.8);

  // the card's outline, then one little rectangle per hole. filled holes
  // (a color, or the picture's pixels) are drawn into the openings
  let d = `M${CUT} 0H${WIDTH}V${HEIGHT}H0V${CUT}Z`;
  let oneColor = ""; // all the holes of one color: a single shape
  let pixels = ""; // each hole its own color
  holes?.forEach((punched, i) => {
    if (!punched) return;
    const x = num(MARGIN_X + ((i % COLS) + 0.5) * CELL_W - holeW / 2);
    const y = num(TOP + (Math.floor(i / COLS) + 0.5) * CELL_H - holeH / 2);
    const rect = `M${x} ${y}h${holeW}v${holeH}h${-holeW}z`;
    d += rect;
    const fill = holeFill(i, options);
    if (options.hole === "color") oneColor += rect;
    else if (fill)
      pixels += `<rect x="${x}" y="${y}" width="${holeW}" height="${holeH}" fill="${fill}"/>`;
  });
  const filled =
    (oneColor ? `<path d="${oneColor}" fill="${options.holeColor}"/>` : "") +
    (pixels ? `<g>${pixels}</g>` : "");

  // column x positions, shared by every row of printing
  const xs = Array.from({ length: COLS }, (_, c) =>
    num(MARGIN_X + (c + 0.5) * CELL_W),
  );
  const columnNumbers = xs
    .map((x, c) => `<text x="${x}" y="${num(TOP - 14 * S)}">${c + 1}</text>`)
    .join("");
  // a row of digits as one text, with a space where it's punched
  const rows = Array.from({ length: ROWS }, (_, r) => {
    const y = num(TOP + (r + 0.5) * CELL_H + 1);
    const chars = xs.map((_, c) => (holes?.[r * COLS + c] ? " " : r % 10));
    return `<text y="${y}" x="${xs.join(" ")}">${chars.join("")}</text>`;
  }).join("");

  const font = `font-family="Roboto Mono, monospace" font-weight="500"`;
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="7.375in" height="3.25in" viewBox="0 0 ${WIDTH} ${HEIGHT}">
<title>${esc(label)} ${esc(date)}</title>
<path d="${d}" fill="${paper}" fill-rule="evenodd"/>
${filled}
<g fill="${ink}" ${font} dominant-baseline="middle">
<text x="${CUT + 16 * S}" y="${26 * S}" font-size="${20 * S}" font-weight="600">${esc(label)}</text>
<text x="${WIDTH - MARGIN_X}" y="${26 * S}" font-size="${20 * S}" font-weight="600" text-anchor="end">${esc(date)}</text>
<text x="${WIDTH - MARGIN_X}" y="${HEIGHT - BOTTOM / 2}" font-size="${15 * S}" text-anchor="end">${esc(CREDIT)}</text>
<g font-size="${Math.round(CELL_W * 0.5)}" text-anchor="middle">${columnNumbers}</g>
<g font-size="${Math.round(CELL_H * 0.6)}" text-anchor="middle" opacity="0.55" xml:space="preserve">${rows}</g>
</g>
</svg>`;
}
