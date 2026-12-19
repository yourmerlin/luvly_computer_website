import { useLayoutEffect, useRef, useState } from "react";
import { Media } from "./PopupWindow.jsx";

// a folder's pieces scattered inside its box like photos on a table
// (a loose grid, nudged + tilted a little), with lines to their nearest
// neighbors. drag a piece to move it (it comes to the front, its lines
// follow), click it to see it big. pieces always stay inside the box.
// used by the play page's drawer (regular mode) and its pop-up window
// (folders opened from the terminal). zoom(path, group) shows a piece big.

const DRAG_FROM = 4; // px moved before a press counts as a drag

// a tiny seeded random, so each folder scatters the same way every time
function seeded(text) {
  let seed = [...text].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7);
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// a loose grid: one cell per piece, each nudged inside its cell + tilted.
// x / y are the piece's center, in % of the box
function scatter(count, name) {
  const rand = seeded(name);
  const cols = Math.max(1, Math.ceil(Math.sqrt(count * 1.6)));
  const rows = Math.ceil(count / cols);
  return {
    rows,
    spots: Array.from({ length: count }, (_, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      // the last row is centered if it isn't full
      const inRow = row === rows - 1 ? count - row * cols : cols;
      const shift = (cols - inRow) / 2;
      return {
        x: ((col + shift + 0.5 + (rand() - 0.5) * 0.5) / cols) * 100,
        y: ((row + 0.5 + (rand() - 0.5) * 0.5) / rows) * 100,
        tilt: (rand() - 0.5) * 8, // degrees
      };
    }),
  };
}

// each piece connects to its 2 nearest neighbors (by where they start)
function nearestPairs(spots) {
  const seen = new Set();
  const pairs = [];
  spots.forEach((a, i) => {
    spots
      .map((b, j) => ({ j, d: Math.hypot(b.x - a.x, b.y - a.y) }))
      .filter(({ j }) => j !== i)
      .sort((p, q) => p.d - q.d)
      .slice(0, 2)
      .forEach(({ j }) => {
        const key = `${Math.min(i, j)}-${Math.max(i, j)}`;
        if (seen.has(key)) return;
        seen.add(key);
        pairs.push([i, j]);
      });
  });
  return pairs;
}

export default function FolderWeb({ folder, zoom }) {
  const count = folder.media.length;
  const [layout] = useState(() => scatter(count, folder.name));
  const [pairs] = useState(() => nearestPairs(layout.spots));
  const [spots, setSpots] = useState(layout.spots);
  const [order, setOrder] = useState(() => folder.media.map((_, i) => i));
  const webRef = useRef(null);
  const pieces = useRef([]);
  const drag = useRef(null); // { i, startX, startY, from: {x, y}, moved }
  const [dragging, setDragging] = useState(null); // index being dragged
  const dragged = useRef(false); // the click after a drag is ignored

  const size = count <= 2 ? "large" : count <= 6 ? "medium" : "small";

  // keeps a center (in %) far enough in that the whole piece is inside
  // measures the piece's real size (offset sizes ignore the pop-in /
  // hover scale, which would make it look smaller than it ends up), turned
  // by its tilt, so it can't poke out once it's full size
  const inside = (i, x, y) => {
    const web = webRef.current;
    const piece = pieces.current[i];
    if (!web || !piece || !web.clientWidth || !web.clientHeight)
      return { x, y };
    const turn = (Math.abs(layout.spots[i].tilt) * Math.PI) / 180;
    const w = piece.offsetWidth;
    const h = piece.offsetHeight;
    const wide = w * Math.cos(turn) + h * Math.sin(turn);
    const tall = w * Math.sin(turn) + h * Math.cos(turn);
    const hx = (wide / 2 / web.clientWidth) * 100;
    const hy = (tall / 2 / web.clientHeight) * 100;
    const fit = (v, h) => (h >= 50 ? 50 : Math.min(100 - h, Math.max(h, v)));
    return { x: fit(x, hx), y: fit(y, hy) };
  };

  // pull every piece inside once sizes are known (images load in later,
  // and the box can change size), so nothing ever pokes out
  // a layout effect, so the first frame is already fitted
  useLayoutEffect(() => {
    const fitAll = () =>
      setSpots((all) => {
        let changed = false;
        const next = all.map((s, i) => {
          const { x, y } = inside(i, s.x, s.y);
          if (Math.abs(x - s.x) > 0.01 || Math.abs(y - s.y) > 0.01)
            changed = true;
          return { ...s, x, y };
        });
        return changed ? next : all;
      });
    fitAll();
    const watch = new ResizeObserver(fitAll);
    watch.observe(webRef.current);
    pieces.current.forEach((el) => el && watch.observe(el));
    return () => watch.disconnect();
    // inside() only reads refs + the fixed layout: running once is right
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toFront = (i) => setOrder((o) => [...o.filter((k) => k !== i), i]);

  const onPointerDown = (i) => (e) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = {
      i,
      startX: e.clientX,
      startY: e.clientY,
      from: { x: spots[i].x, y: spots[i].y },
      moved: false,
    };
    toFront(i);
  };

  const onPointerMove = (e) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.startX;
    const dy = e.clientY - d.startY;
    if (!d.moved && Math.hypot(dx, dy) < DRAG_FROM) return;
    if (!d.moved) setDragging(d.i);
    d.moved = true;
    const web = webRef.current;
    const { x, y } = inside(
      d.i,
      d.from.x + (dx / web.clientWidth) * 100,
      d.from.y + (dy / web.clientHeight) * 100,
    );
    setSpots((all) => all.map((s, k) => (k === d.i ? { ...s, x, y } : s)));
  };

  const onPointerUp = () => {
    if (drag.current?.moved) dragged.current = true;
    drag.current = null;
    setDragging(null);
  };

  const onClick = (path) => () => {
    if (dragged.current) {
      dragged.current = false;
      return;
    }
    zoom(path, folder.media);
  };

  return (
    <div
      ref={webRef}
      className={`play-web play-web-${size}`}
      style={{ "--rows": layout.rows }}
    >
      <svg
        className="play-web-lines"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        {pairs.map(([a, b], k) => (
          <line
            key={k}
            x1={spots[a].x}
            y1={spots[a].y}
            x2={spots[b].x}
            y2={spots[b].y}
            vectorEffect="non-scaling-stroke"
            style={{ animationDelay: `${k * 40}ms` }}
          />
        ))}
      </svg>

      {folder.media.map((path, i) => (
        <button
          key={path}
          ref={(el) => (pieces.current[i] = el)}
          className={dragging === i ? "play-piece is-dragging" : "play-piece"}
          style={{
            left: `${spots[i].x}%`,
            top: `${spots[i].y}%`,
            zIndex: order.indexOf(i) + 1,
            "--tilt": `${spots[i].tilt}deg`,
            animationDelay: `${i * 60}ms`,
          }}
          onPointerDown={onPointerDown(i)}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onClick={onClick(path)}
        >
          <Media path={path} />
        </button>
      ))}
    </div>
  );
}
