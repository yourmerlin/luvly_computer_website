// a little node-graph of interests: boxes with dots, joined by curvy arrows
// (like an old flowchart / patch diagram). everything is currentColor so it
// follows the light/dark theme.
//
// used on the about page (the defaults below) and the research page (which
// passes its own nodes/edges/viewBox, see Research.jsx).
//
// to change an interest, edit NODES (label + top-left x/y). box widths are
// worked out from the label length (Roboto Mono is 0.6em per character).
// to rewire, edit EDGES: `from` box + which side its dot sits on (`dot`),
// the direction the line leaves in (`out`), and the `to` box + `side` the
// arrow lands on (`t` = how far along that side, 0..1, `k` = how wide the
// curve swoops).

import { useId } from "react";

const FONT = 12;
const CHAR = FONT * 0.6;
const PAD = 15;
const H = 30;

// laid out in tidy rows: left boxes share a left edge (x 30), right boxes
// share a right edge (x 370), and the middle row is centered on x 200
const NODES = {
  etex: { label: "e-textiles", x: 30, y: 20 },
  soft: { label: "soft circuits", x: 246, y: 20 },
  algo: { label: "algorithmic textiles", x: 113, y: 100 },
  gl: { label: "openGL", x: 30, y: 180 },
  cg: { label: "computer graphics", x: 218, y: 180 },
  webgl: { label: "webGL", x: 30, y: 260 },
  edu: { label: "open-source curricula", x: 189, y: 260 },
};

const EDGES = [
  {
    from: "etex",
    dot: "right",
    out: "right",
    to: "algo",
    side: "top",
    t: 0.3,
    k: 45,
  },
  { from: "etex", dot: "left", out: "left", to: "algo", side: "left", k: 75 },
  {
    from: "soft",
    dot: "left",
    out: "left",
    to: "etex",
    side: "top",
    t: 0.7,
    k: 40,
  },
  { from: "algo", dot: "right", out: "right", to: "cg", side: "top", t: 0.6 },
  { from: "algo", dot: "left", out: "bottom", to: "gl", side: "top" },
  { from: "gl", dot: "right", out: "right", to: "cg", side: "left" },
  {
    from: "gl",
    dot: "left",
    out: "bottom",
    to: "webgl",
    side: "top",
    t: 0.3,
    k: 45,
  },
  {
    from: "webgl",
    dot: "right",
    out: "bottom",
    to: "webgl",
    side: "bottom",
    t: 0.3,
    k: 55,
  },
  { from: "cg", dot: "left", out: "left", to: "edu", side: "left", k: 90 },
  { from: "edu", dot: "right", out: "right", to: "soft", side: "right", k: 60 },
];

const DIR = {
  left: [-1, 0],
  right: [1, 0],
  top: [0, -1],
  bottom: [0, 1],
};

const toBoxes = (nodes) =>
  Object.fromEntries(
    Object.entries(nodes).map(([id, n]) => [
      id,
      { ...n, w: Math.round(n.label.length * CHAR + PAD * 2), h: H },
    ]),
  );

function dotPoint(b, side) {
  const cy = b.y + b.h / 2;
  return side === "left" ? [b.x + 10, cy] : [b.x + b.w - 10, cy];
}

function anchor(b, side, t = 0.5) {
  if (side === "left") return [b.x, b.y + b.h * t];
  if (side === "right") return [b.x + b.w, b.y + b.h * t];
  if (side === "top") return [b.x + b.w * t, b.y];
  return [b.x + b.w * t, b.y + b.h];
}

function edgePath(boxes, { from, dot, out, to, side, t, k = 70 }) {
  const [sx, sy] = dotPoint(boxes[from], dot);
  const [ex, ey] = anchor(boxes[to], side, t);
  const [ox, oy] = DIR[out];
  const [ix, iy] = DIR[side];
  return `M ${sx} ${sy} C ${sx + ox * k} ${sy + oy * k}, ${ex + ix * k} ${ey + iy * k}, ${ex} ${ey}`;
}

export default function InterestsGraph({
  nodes = NODES,
  edges = EDGES,
  viewBox = "-17 -1 434 331", // centered on the boxes (x 200)
  label = "current interests",
  className = "",
}) {
  const boxes = toBoxes(nodes);
  const labels = Object.values(nodes).map((n) => n.label);
  // each graph needs its own arrowhead id when two share a page
  const arrowId = `arrow-${useId().replace(/:/g, "")}`;

  return (
    <figure className={`interests-graph ${className}`.trim()}>
      <svg
        viewBox={viewBox}
        role="img"
        aria-label={`${label}: ${labels.join(", ")}`}
      >
        <defs>
          <marker
            id={arrowId}
            viewBox="0 0 10 10"
            refX="9"
            refY="5"
            markerWidth="7"
            markerHeight="7"
            orient="auto-start-reverse"
          >
            <path d="M 0 0 L 10 5 L 0 10 z" fill="currentColor" />
          </marker>
        </defs>

        {Object.entries(boxes).map(([id, b]) => (
          <g key={id}>
            <rect
              x={b.x}
              y={b.y}
              width={b.w}
              height={b.h}
              fill="var(--bg-color)"
              stroke="currentColor"
              strokeWidth="1.2"
            />
            <text
              x={b.x + b.w / 2}
              y={b.y + b.h / 2}
              textAnchor="middle"
              dominantBaseline="central"
              fontSize={FONT}
              fill="currentColor"
            >
              {b.label}
            </text>
          </g>
        ))}

        {edges.map((e, i) => (
          <path
            key={i}
            d={edgePath(boxes, e)}
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            markerEnd={`url(#${arrowId})`}
          />
        ))}

        {edges.map((e, i) => {
          const [cx, cy] = dotPoint(boxes[e.from], e.dot);
          return <circle key={i} cx={cx} cy={cy} r="3.5" fill="currentColor" />;
        })}
      </svg>
    </figure>
  );
}
