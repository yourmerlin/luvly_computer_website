// the boxes + arrows for the research page's interest graph
// (drawn by components/InterestsGraph.jsx; see the notes at the top there).
// tidy rows centered on x 200: left boxes share a left edge (x 30), right
// boxes share a right edge (x 370), single boxes are centered.

export const RESEARCH_NODES = {
  law: { label: "information law & policy", x: 98, y: 20 },
  etex: { label: "e-textiles", x: 30, y: 100 },
  oss: { label: "open-source tools", x: 218, y: 100 },
  learn: { label: "learning creative technology", x: 84, y: 180 },
};

export const RESEARCH_EDGES = [
  {
    from: "law",
    dot: "left",
    out: "left",
    to: "etex",
    side: "top",
    t: 0.5,
    k: 45,
  },
  {
    from: "law",
    dot: "right",
    out: "right",
    to: "oss",
    side: "top",
    t: 0.6,
    k: 45,
  },
  { from: "etex", dot: "right", out: "right", to: "oss", side: "left" },
  { from: "etex", dot: "left", out: "left", to: "learn", side: "left", k: 70 },
  {
    from: "oss",
    dot: "left",
    out: "bottom",
    to: "learn",
    side: "top",
    t: 0.7,
    k: 40,
  },
  {
    from: "learn",
    dot: "right",
    out: "right",
    to: "law",
    side: "right",
    k: 70,
  },
];
