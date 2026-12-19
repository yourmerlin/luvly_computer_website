import { useLayoutEffect, useRef, useState } from "react";

const NUDGE = 0.02;

export default function CalloutStage({ center, notes }) {
  const stageRef = useRef(null);
  const centerRef = useRef(null);
  const noteRefs = useRef({});
  const lineRefs = useRef({});
  const [spots, setSpots] = useState(() =>
    Object.fromEntries(notes.map((n) => [n.id, { x: n.x, y: n.y }])),
  );
  const drag = useRef(null);

  const clamp = (id, x, y) => {
    const stage = stageRef.current.getBoundingClientRect();
    const note = noteRefs.current[id].getBoundingClientRect();
    return {
      x: Math.min(Math.max(x, 0), 1 - note.width / stage.width),
      y: Math.min(Math.max(y, 0), 1 - note.height / stage.height),
    };
  };

  const onPointerDown = (id) => (event) => {
    if (event.button !== 0) return;
    const stage = stageRef.current.getBoundingClientRect();
    if (!stage.width) return; // phones: the notes are stacked, not movable
    drag.current = {
      id,
      startX: event.clientX,
      startY: event.clientY,
      from: spots[id],
      w: stage.width,
      h: stage.height,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const onPointerMove = (event) => {
    const d = drag.current;
    if (!d) return;
    const x = d.from.x + (event.clientX - d.startX) / d.w;
    const y = d.from.y + (event.clientY - d.startY) / d.h;
    setSpots((s) => ({ ...s, [d.id]: clamp(d.id, x, y) }));
  };
  const onPointerUp = () => {
    drag.current = null;
  };
  const onKeyDown = (id) => (event) => {
    const moves = {
      ArrowLeft: [-NUDGE, 0],
      ArrowRight: [NUDGE, 0],
      ArrowUp: [0, -NUDGE],
      ArrowDown: [0, NUDGE],
    };
    const move = moves[event.key];
    if (!move) return;
    event.preventDefault();
    setSpots((s) => ({
      ...s,
      [id]: clamp(id, s[id].x + move[0], s[id].y + move[1]),
    }));
  };

  useLayoutEffect(() => {
    const stageEl = stageRef.current;
    const draw = () => {
      const stage = stageEl.getBoundingClientRect();
      const c = centerRef.current.getBoundingClientRect();
      for (const n of notes) {
        const line = lineRefs.current[n.id];
        const note = noteRefs.current[n.id]?.getBoundingClientRect();
        if (!line || !note) continue;
        const fromLeft = note.left + note.width / 2 < c.left + c.width / 2;
        const sx = (fromLeft ? note.right : note.left) - stage.left;
        const sy = note.top + Math.min(18, note.height / 2) - stage.top;
        const bend = sx + (fromLeft ? 28 : -28);
        const px = Math.min(
          Math.max(bend, c.left - stage.left),
          c.right - stage.left,
        );
        const py = Math.min(
          Math.max(sy, c.top - stage.top),
          c.bottom - stage.top,
        );
        line.path.setAttribute("d", `M${sx} ${sy}H${bend}L${px} ${py}`);
        line.dot.setAttribute("x", px - 4);
        line.dot.setAttribute("y", py - 4);
      }
    };
    draw();
    const resize = new ResizeObserver(draw);
    resize.observe(stageEl);
    return () => resize.disconnect();
  }, [spots, notes]);

  return (
    <div className="callout-stage" ref={stageRef}>
      <svg className="callout-lines" aria-hidden="true">
        {notes.map((n) => (
          <g
            key={n.id}
            ref={(g) => {
              if (g)
                lineRefs.current[n.id] = {
                  path: g.querySelector("path"),
                  dot: g.querySelector("rect"),
                };
            }}
          >
            <path />
            <rect width="8" height="8" />
          </g>
        ))}
      </svg>
      <div className="callout-center" ref={centerRef}>
        {center}
      </div>
      {notes.map((n) => (
        <section
          key={n.id}
          className={`callout callout-${n.id}`}
          ref={(el) => {
            if (el) noteRefs.current[n.id] = el;
          }}
          style={{
            "--x": `${spots[n.id].x * 100}%`,
            "--y": `${spots[n.id].y * 100}%`,
          }}
          aria-label={n.title}
        >
          <div
            className="callout-bar"
            role="button"
            tabIndex={0}
            aria-label={`move the ${n.title} note (arrow keys)`}
            onPointerDown={onPointerDown(n.id)}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            onKeyDown={onKeyDown(n.id)}
          >
            <span>{n.title}</span>
            <span className="callout-grip" aria-hidden="true">
              ⠿
            </span>
          </div>
          <div className="callout-body">{n.body}</div>
        </section>
      ))}
    </div>
  );
}
