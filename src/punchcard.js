// basic row/col logic for converting pixels into a grid format  on the punchcard

// what can be controlled by the users
export const COLS = 160;
export const ROWS = 80;

// the paper size (static, no change)
export const WIDTH = 3200;
export const HEIGHT = Math.round(WIDTH / (7.375 / 3.25));
const S = WIDTH / 1600;
const CUT = 60 * S;
const MARGIN_X = 40 * S;
const TOP = 78 * S;
const BOTTOM = 34 * S;
const CREDIT = "made by @luvlycomputer";

const cellsFor = (cols = COLS, rows = ROWS) => ({
  cols,
  rows,
  cellW: (WIDTH - MARGIN_X * 2) / cols,
  cellH: (HEIGHT - TOP - BOTTOM) / rows,
});

const numberSize = ({ cellW }) => Math.min(Math.round(cellW * 0.5), 14 * S);
const digitSize = ({ cellH }) => Math.min(Math.round(cellH * 0.6), 16 * S);

// bayer ordered dither, spreads the threadhold so soft shading turns into a pattern of holes

// bayer dithering
// instead of converting no hole -> hole using light -> dark
// able to create more detail without more holes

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

const SHARPEN = 0.9;
const CLIP = 0.02;

let sampler = null;
let half = null;

// when users control the row/col it actually
export function sample(source, sourceW, sourceH, mirror, zoom = 1, grid = {}) {
  const {
    cols: COLS,
    rows: ROWS,
    cellW: CELL_W,
    cellH: CELL_H,
  } = cellsFor(grid.cols, grid.rows);
  if (!sampler) {
    sampler = document.createElement("canvas");
    half = document.createElement("canvas");
  }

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
  return { lum, rgb: data, cols: COLS, rows: ROWS };
}

// bayer dithering <3
export function punch(
  { lum, cols = COLS },
  { threshold = 0.5, dither = 32, invert = false },
) {
  const pattern = dither ? bayer(dither) : null;
  const holes = new Array(lum.length);
  for (let i = 0; i < lum.length; i++) {
    const x = i % cols;
    const y = Math.floor(i / cols);
    const t = pattern
      ? threshold + pattern[(y % dither) * dither + (x % dither)] * 0.6
      : threshold;
    const dark = lum[i] < t;
    holes[i] = invert ? !dark : dark;
  }
  return holes;
}

export const TEXTURES = { none: 0, subtle: 0.3, heavy: 1 };
const GRAIN_STEP = 4;

// diy paper grain texture
// soft bloctches (clusters or noise)
// fine speckles (nosie itself)
// random fibers

let grain = null;
function paperGrain() {
  if (grain) return grain;
  const w = Math.ceil(WIDTH / GRAIN_STEP);
  const h = Math.ceil(HEIGHT / GRAIN_STEP);

  // 1. blotches: a tiny random image, stretched up smoothly
  const small = document.createElement("canvas");
  small.width = Math.ceil(w / 16);
  small.height = Math.ceil(h / 16);
  const sctx = small.getContext("2d");
  const blot = sctx.createImageData(small.width, small.height);
  for (let i = 0; i < blot.data.length; i += 4) {
    blot.data[i] = 128 + (Math.random() - 0.5) * 60;
    blot.data[i + 3] = 255;
  }
  sctx.putImageData(blot, 0, 0);
  const flecks = document.createElement("canvas");
  flecks.width = w;
  flecks.height = h;
  const fctx = flecks.getContext("2d");
  fctx.imageSmoothingQuality = "high";
  fctx.drawImage(small, 0, 0, w, h);

  // specks
  const img = fctx.getImageData(0, 0, w, h);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const v = d[i] + (Math.random() - 0.5) * 150;
    const light = v > 128;
    d[i] = d[i + 1] = d[i + 2] = light ? 255 : 0;
    d[i + 3] = Math.min(255, Math.abs(v - 128) * 1.1);
  }
  fctx.putImageData(img, 0, 0);

  grain = document.createElement("canvas");
  grain.width = WIDTH;
  grain.height = HEIGHT;
  const ctx = grain.getContext("2d");
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(flecks, 0, 0, WIDTH, HEIGHT);

  // fibers
  ctx.lineCap = "round";
  const fibers = Math.round((WIDTH * HEIGHT) / 12000);
  for (let f = 0; f < fibers; f++) {
    const x = Math.random() * WIDTH;
    const y = Math.random() * HEIGHT;
    const len = (6 + Math.random() * 24) * S;
    const angle = Math.random() * Math.PI;
    const dx = Math.cos(angle) * len;
    const dy = Math.sin(angle) * len;
    const bend = (Math.random() - 0.5) * len * 0.5;
    ctx.strokeStyle =
      Math.random() < 0.5 ? "rgba(255,255,255,0.4)" : "rgba(0,0,0,0.25)";
    ctx.lineWidth = (0.6 + Math.random() * 0.8) * S;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + dx / 2 + bend, y + dy / 2 - bend, x + dx, y + dy);
    ctx.stroke();
  }
  return grain;
}

// wrinkles + fold lines, like the card's been carried around in a pocket.
// instead of drawing lines, this builds a little height map of the paper
// (how far each spot sits up or down) and lights it from the top left, the
// way real paper catches light:
//   folds: 1 or 2 creases right across the card, sharp at the crease and
//     sloping away flat on both sides (one side lit, the other in shadow)
//   wrinkles: short wandering ridges + valleys that fade out at their ends
//   bumps: a few big soft swells, since paper never lies perfectly flat
// slopes facing the light get a see-through white, slopes facing away a
// see-through black, so it works on any card color. made once per visit
// (random each time) and shared by the live card, the png and the svg.
// how strongly it shows, per paper grain setting
const WRINKLE_STRENGTH = { none: 0, subtle: 0.6, heavy: 1 };
const BUMP_STEP = 2; // the height map has 1 point per 2 card pixels
const LIGHT_DIR = (() => {
  const [x, y, z] = [-0.55, -0.75, 0.9]; // from the top left, fairly low
  const len = Math.hypot(x, y, z);
  return [x / len, y / len, z / len];
})();
const SHADE_GAIN = 3.2; // how strongly a slope turns into light / shadow

// the lighting as see-through black + white pixels (w x h, rgba)
let crumpled = null;
export function wrinklePixels() {
  if (crumpled) return crumpled;
  const w = Math.ceil(WIDTH / BUMP_STEP);
  const h = Math.ceil(HEIGHT / BUMP_STEP);
  const height = new Float32Array(w * h);
  const rand = (a, b) => a + Math.random() * (b - a);
  const u = S / BUMP_STEP; // card units -> height map points

  // push the paper down (depth > 0, a valley) or up (depth < 0, a ridge)
  // along a line of points. reach = how far out the slope goes. curve 2
  // is steepest right at the crease and flattens out smoothly by reach.
  // taper fades the crease out toward both ends, like a real wrinkle
  const crease = (pts, reach, depth, { curve = 2, taper = false } = {}) => {
    const segs = [];
    let total = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, y0] = pts[i];
      const [x1, y1] = pts[i + 1];
      const len = Math.hypot(x1 - x0, y1 - y0) || 1;
      segs.push({ x0, y0, dx: x1 - x0, dy: y1 - y0, len, start: total });
      total += len;
    }
    const xs = pts.map((p) => p[0]);
    const ys = pts.map((p) => p[1]);
    const left = Math.max(0, Math.floor(Math.min(...xs) - reach));
    const right = Math.min(w - 1, Math.ceil(Math.max(...xs) + reach));
    const top = Math.max(0, Math.floor(Math.min(...ys) - reach));
    const bottom = Math.min(h - 1, Math.ceil(Math.max(...ys) + reach));
    for (let y = top; y <= bottom; y++) {
      for (let x = left; x <= right; x++) {
        // the nearest point on the crease, and how far along it that is
        let best = reach;
        let along = 0;
        for (const s of segs) {
          let t = ((x - s.x0) * s.dx + (y - s.y0) * s.dy) / (s.len * s.len);
          t = t < 0 ? 0 : t > 1 ? 1 : t;
          const d = Math.hypot(x - s.x0 - t * s.dx, y - s.y0 - t * s.dy);
          if (d < best) {
            best = d;
            along = (s.start + t * s.len) / total;
          }
        }
        if (best >= reach) continue;
        let amount = depth * Math.pow(1 - best / reach, curve);
        if (taper) amount *= Math.sin(Math.PI * along);
        height[y * w + x] -= amount;
      }
    }
  };

  // bumps: big soft swells up or down
  const bumps = Math.round(rand(10, 16));
  for (let i = 0; i < bumps; i++) {
    const cx = rand(0, w);
    const cy = rand(0, h);
    const r = rand(60, 180) * u;
    const lift = rand(-1, 1) * r * 0.035;
    const x0 = Math.max(0, Math.floor(cx - r * 2.5));
    const x1 = Math.min(w - 1, Math.ceil(cx + r * 2.5));
    const y0 = Math.max(0, Math.floor(cy - r * 2.5));
    const y1 = Math.min(h - 1, Math.ceil(cy + r * 2.5));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const d2 = ((x - cx) ** 2 + (y - cy) ** 2) / (r * r);
        height[y * w + x] += lift * Math.exp(-d2);
      }
    }
  }

  // folds: one roughly up and down, sometimes one across. as the card's
  // been folded and flattened again, the crease is a shallow sharp valley
  // that runs far out to the sides
  const fx = rand(0.3, 0.7) * w;
  const tilt = rand(-0.04, 0.04) * w;
  crease(
    [
      [fx - tilt, -5],
      [fx + tilt, h + 5],
    ],
    rand(90, 140) * u,
    rand(7, 10) * u,
  );
  if (Math.random() < 0.6) {
    const fy = rand(0.35, 0.65) * h;
    const lean = rand(-0.06, 0.06) * h;
    crease(
      [
        [-5, fy - lean],
        [w + 5, fy + lean],
      ],
      rand(70, 110) * u,
      rand(5, 8) * u,
    );
  }

  // wrinkles: a wandering zigzag of short straight bits, some with a
  // little branch off the middle
  const zigzag = (x, y, angle, steps) => {
    const pts = [[x, y]];
    for (let i = 0; i < steps; i++) {
      angle += rand(-0.3, 0.3);
      const len = rand(30, 90) * u;
      x += Math.cos(angle) * len;
      y += Math.sin(angle) * len;
      pts.push([x, y]);
    }
    return pts;
  };
  const wrinkle = (pts, size) => {
    const reach = rand(12, 26) * u * size;
    const sign = Math.random() < 0.5 ? 1 : -1; // valley or ridge
    crease(pts, reach, sign * reach * rand(0.04, 0.08), { taper: true });
  };
  const count = Math.round(rand(18, 28));
  for (let i = 0; i < count; i++) {
    const angle = rand(0, Math.PI * 2);
    const pts = zigzag(rand(0, w), rand(0, h), angle, Math.round(rand(2, 5)));
    wrinkle(pts, 1);
    if (Math.random() < 0.4) {
      const [bx, by] = pts[Math.floor(pts.length / 2)];
      const turn = rand(0.5, 1.2) * (Math.random() < 0.5 ? -1 : 1);
      wrinkle(zigzag(bx, by, angle + turn, Math.round(rand(2, 3))), 0.7);
    }
  }

  // light it: each point's slope -> how much more or less it faces the
  // light than flat paper does
  const [lx, ly, lz] = LIGHT_DIR;
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const gx = (height[x < w - 1 ? i + 1 : i] - height[x > 0 ? i - 1 : i]) / 2;
      const gy =
        (height[y < h - 1 ? i + w : i] - height[y > 0 ? i - w : i]) / 2;
      const facing = (-gx * lx - gy * ly + lz) / Math.hypot(gx, gy, 1);
      const shade = (facing - lz) * SHADE_GAIN;
      const o = i * 4;
      if (shade < 0) {
        data[o + 3] = Math.min(150, -shade * 255); // shadow
      } else {
        data[o] = data[o + 1] = data[o + 2] = 255;
        data[o + 3] = Math.min(120, shade * 255 * 0.8); // light
      }
    }
  }
  crumpled = { w, h, data };
  return crumpled;
}

// the same lighting as a canvas, made once, to draw over the card
let crumpleCanvas = null;
function wrinkleCanvas() {
  if (crumpleCanvas) return crumpleCanvas;
  const { w, h, data } = wrinklePixels();
  crumpleCanvas = document.createElement("canvas");
  crumpleCanvas.width = w;
  crumpleCanvas.height = h;
  crumpleCanvas.getContext("2d").putImageData(new ImageData(data, w, h), 0, 0);
  return crumpleCanvas;
}

function drawWrinkles(ctx, strength) {
  ctx.save();
  ctx.globalAlpha = strength;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(wrinkleCanvas(), 0, 0, WIDTH, HEIGHT);
  ctx.restore();
}

// for the svg: the lighting as a png, stretched over the card
function wrinklesSvg(strength) {
  const url = wrinkleCanvas().toDataURL("image/png");
  return `<image href="${url}" x="0" y="0" width="${WIDTH}" height="${HEIGHT}" preserveAspectRatio="none" opacity="${num3(strength)}"/>`;
}

// the card's outline (the corner cut off), as a path to fill or clip with
function cardPath(ctx) {
  ctx.beginPath();
  ctx.moveTo(CUT, 0);
  ctx.lineTo(WIDTH, 0);
  ctx.lineTo(WIDTH, HEIGHT);
  ctx.lineTo(0, HEIGHT);
  ctx.lineTo(0, CUT);
  ctx.closePath();
}

// the blank card (paper + all its printing) is drawn once and reused, so
// the live card only has to cut holes each frame
let blank = null;
let blankKey = "";

function drawBlank({ paper, ink, label, date, texture = "none", cols, rows }) {
  const grid = cellsFor(cols, rows);
  const { cellW: CELL_W, cellH: CELL_H } = grid;
  const key = [paper, ink, label, date, texture, grid.cols, grid.rows].join(
    "|",
  );
  if (blank && blankKey === key) return blank;
  blank = blank || document.createElement("canvas");
  blankKey = key;
  blank.width = WIDTH;
  blank.height = HEIGHT;
  const ctx = blank.getContext("2d");

  // the paper, with its corner cut off
  ctx.clearRect(0, 0, WIDTH, HEIGHT);
  ctx.fillStyle = paper;
  cardPath(ctx);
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
  ctx.font = `500 ${numberSize(grid)}px "Roboto Mono", monospace`;
  for (let c = 0; c < grid.cols; c++) {
    ctx.fillText(String(c + 1), MARGIN_X + (c + 0.5) * CELL_W, TOP - 14 * S);
  }

  // a printed digit in every spot (rows count 0-9 down the card)
  ctx.font = `500 ${digitSize(grid)}px "Roboto Mono", monospace`;
  ctx.globalAlpha = 0.55;
  for (let r = 0; r < grid.rows; r++) {
    for (let c = 0; c < grid.cols; c++) {
      const cx = MARGIN_X + (c + 0.5) * CELL_W;
      const cy = TOP + (r + 0.5) * CELL_H;
      ctx.fillText(String(r % 10), cx, cy + 1);
    }
  }
  ctx.globalAlpha = 1;

  // the paper grain, blended over the paper and its printing (so the ink
  // looks printed into it too), only inside the card's outline
  // wrinkles + folds go under it, so the grain sits over them too
  const amount = TEXTURES[texture] || 0;
  if (amount) {
    ctx.save();
    cardPath(ctx);
    ctx.clip();
    drawWrinkles(ctx, WRINKLE_STRENGTH[texture] || 0);
    ctx.globalAlpha = amount * 0.25;
    ctx.drawImage(paperGrain(), 0, 0);
    ctx.restore();
  }
  return blank;
}

// hole gui settings
function holeFill(i, { hole, holeColor, rgb }) {
  if (hole === "color") return holeColor;
  if (hole === "photo" && rgb)
    return `rgb(${rgb[i * 4]},${rgb[i * 4 + 1]},${rgb[i * 4 + 2]})`;
  return null; // see-through
}

export function drawCard(canvas, holes, options) {
  if (canvas.width !== WIDTH) canvas.width = WIDTH;
  if (canvas.height !== HEIGHT) canvas.height = HEIGHT;
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, WIDTH, HEIGHT);
  ctx.drawImage(drawBlank(options), 0, 0);
  const { cols, rows, cellW, cellH } = cellsFor(options.cols, options.rows);
  // holes from a different grid size (mid-change) would land wrong
  if (!holes || holes.length !== cols * rows) return;

  const holeW = cellW * 0.6;
  const holeH = cellH * 0.8;
  for (let i = 0; i < holes.length; i++) {
    if (!holes[i]) continue;
    const x = MARGIN_X + ((i % cols) + 0.5) * cellW - holeW / 2;
    const y = TOP + (Math.floor(i / cols) + 0.5) * cellH - holeH / 2;
    ctx.clearRect(x, y, holeW, holeH);
    const fill = holeFill(i, options);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fillRect(x, y, holeW, holeH);
    }
  }
}

const esc = (t) =>
  String(t).replace(
    /[&<>"]/g,
    (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch],
  );
const num = (n) => Math.round(n * 10) / 10;
const num3 = (n) => Math.round(n * 1000) / 1000; // for faint opacities

// what gets exported to the svg

export function cardSvg(holes, options) {
  const { paper, ink, label, date } = options;
  const grid = cellsFor(options.cols, options.rows);
  const { cols: COLS, rows: ROWS, cellW: CELL_W, cellH: CELL_H } = grid;
  if (holes && holes.length !== COLS * ROWS) holes = null; // mid-change
  const holeW = num(CELL_W * 0.6);
  const holeH = num(CELL_H * 0.8);

  let d = `M${CUT} 0H${WIDTH}V${HEIGHT}H0V${CUT}Z`;
  let oneColor = "";
  let pixels = "";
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

  const rows = Array.from({ length: ROWS }, (_, r) => {
    const y = num(TOP + (r + 0.5) * CELL_H + 1);
    const kept = xs.filter((_, c) => !holes?.[r * COLS + c]);
    if (!kept.length) return "";
    const digits = String(r % 10).repeat(kept.length);
    return `<text y="${y}" x="${kept.join(" ")}">${digits}</text>`;
  }).join("");

  const font = `font-family="Roboto Mono, monospace" font-weight="500"`;

  const amount = (TEXTURES[options.texture] || 0) * 0.5;
  const k = num(amount * 1.7); // how fast a fleck gets solid
  const half = num(amount * 0.85);
  const grainFilter = amount
    ? `<defs><filter id="paper-grain" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB">
<feTurbulence type="fractalNoise" baseFrequency="${num(0.3 / GRAIN_STEP)}" numOctaves="4" seed="7" result="noise"/>
<feColorMatrix in="noise" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -${k} 0 0 0 ${half}" result="dark"/>
<feColorMatrix in="noise" type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  ${k} 0 0 0 -${half}" result="light"/>
<feMerge result="grained"><feMergeNode in="SourceGraphic"/><feMergeNode in="dark"/><feMergeNode in="light"/></feMerge>
<feComposite in="grained" in2="SourceGraphic" operator="in"/>
</filter></defs>
`
    : "";
  const grainAttr = amount ? ` filter="url(#paper-grain)"` : "";
  // wrinkles + folds, over the printing like on the canvas, clipped to the
  // card (and kept out of the holes)
  const crumple = WRINKLE_STRENGTH[options.texture] || 0;
  const wrinkleLayer = crumple
    ? `<clipPath id="card-shape"><path d="${d}" clip-rule="evenodd"/></clipPath>
<g clip-path="url(#card-shape)">${wrinklesSvg(crumple)}</g>
`
    : "";
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="7.375in" height="3.25in" viewBox="0 0 ${WIDTH} ${HEIGHT}">
<title>${esc(label)} ${esc(date)}</title>
${grainFilter}<path d="${d}" fill="${paper}" fill-rule="evenodd"${grainAttr}/>
${filled}
<g fill="${ink}" ${font} dominant-baseline="middle">
<text x="${CUT + 16 * S}" y="${26 * S}" font-size="${20 * S}" font-weight="600">${esc(label)}</text>
<text x="${WIDTH - MARGIN_X}" y="${26 * S}" font-size="${20 * S}" font-weight="600" text-anchor="end">${esc(date)}</text>
<text x="${WIDTH - MARGIN_X}" y="${HEIGHT - BOTTOM / 2}" font-size="${15 * S}" text-anchor="end">${esc(CREDIT)}</text>
<g font-size="${numberSize(grid)}" text-anchor="middle">${columnNumbers}</g>
<g font-size="${digitSize(grid)}" text-anchor="middle" opacity="0.55">${rows}</g>
</g>
${wrinkleLayer}</svg>`;
}
