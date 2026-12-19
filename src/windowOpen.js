// the classic mac "window opening" animation: a trail of outlines grows from
// the thing that was clicked (`from`, an element) out to the window that
// opens (`to`), then the window fades in.

const STEPS = 7; // how many outlines in the trail
const STEP_MS = 35; // time between outlines
const COLOR = "#0005d0";

export function openFrom(from, to) {
  if (!from || !to) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const a = from.getBoundingClientRect();
  const b = to.getBoundingClientRect();
  if (!a.width || !b.width) return;

  for (let i = 1; i <= STEPS; i++) {
    const t = i / STEPS;
    const mix = (x, y) => x + (y - x) * t;
    const rect = document.createElement("div");
    Object.assign(rect.style, {
      position: "fixed",
      left: `${mix(a.left, b.left)}px`,
      top: `${mix(a.top, b.top)}px`,
      width: `${mix(a.width, b.width)}px`,
      height: `${mix(a.height, b.height)}px`,
      border: `1px solid ${COLOR}`,
      zIndex: 1000,
      pointerEvents: "none",
      opacity: 0,
    });
    document.body.appendChild(rect);
    rect
      .animate([{ opacity: 0 }, { opacity: 1 }, { opacity: 0 }], {
        duration: STEP_MS * 4,
        delay: i * STEP_MS,
      })
      .finished.finally(() => rect.remove());
  }

  // the window itself appears as the trail reaches it
  to.animate([{ opacity: 0 }, { opacity: 1 }], {
    duration: 180,
    delay: STEPS * STEP_MS,
    fill: "backwards",
    easing: "ease-out",
  });
}
