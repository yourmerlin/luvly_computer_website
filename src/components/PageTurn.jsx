import { useRef } from "react";
import { Link, useLocation, useNavigate } from "react-router";

const TURN_AT = 0.4; // let go past this much of the biggest fold = turn the page
const TURN_MS = 450; // how long the page takes to fold away (see project-page.css)

// a project page as a sheet of paper with its bottom-right corner folded
// over. the folded corner is the way to the next project: pull it up and
// to the left to peel the page back (it shows the next page underneath),
// and let go far enough to turn to it. a click, a tap or enter works too.
//
// the fold's size is the css variable --fold on .paper; dragging sets it
// straight on the element, everything else draws from it (project-page.css)
export default function PageTurn({ next, children }) {
  const paperRef = useRef(null);
  const drag = useRef(null);
  const dragged = useRef(false); // a drag shouldn't also count as a click
  const navigate = useNavigate();
  const location = useLocation();
  // turning a page swaps this page for the next one instead of adding to
  // the history, so "back" still goes straight to the list (and keeps
  // knowing it came from there)
  const goNext = () =>
    navigate(next.to, { replace: true, state: location.state });

  const setFold = (px) =>
    paperRef.current.style.setProperty("--fold", `${px}px`);

  const turn = () => {
    const paper = paperRef.current;
    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    if (reduceMotion) return goNext();
    paper.classList.remove("is-dragging");
    paper.classList.add("is-turning");
    setFold(Math.max(paper.offsetWidth, window.innerHeight));
    setTimeout(goNext, TURN_MS);
  };

  // how far the pointer has pulled the corner in, along the diagonal: for a
  // 45° fold that's the average of how far left and how far up it went
  const pullOf = (e, d) =>
    (d.cornerX - e.clientX + (d.cornerY - e.clientY)) / 2;

  const onPointerDown = (e) => {
    if (e.button !== 0) return;
    e.preventDefault(); // no text selecting or link dragging while pulling
    const paper = paperRef.current;
    const box = paper.getBoundingClientRect();
    const rest = parseFloat(getComputedStyle(paper).getPropertyValue("--fold"));
    const d = {
      id: e.pointerId,
      cornerX: box.right,
      cornerY: box.bottom,
      rest,
      // the biggest it can be pulled: about the size of the screen
      max: Math.min(box.width, box.height, window.innerHeight * 0.8, 700),
      fold: rest,
    };
    // where it was grabbed, so the fold moves with the pointer right away
    // (instead of only once the pointer is past the fold's edge)
    d.start = pullOf(e, d);
    drag.current = d;
    dragged.current = false;
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e) => {
    const d = drag.current;
    if (!d || e.pointerId !== d.id) return;
    const moved = pullOf(e, d) - d.start;
    if (!dragged.current && Math.abs(moved) < 4) return; // just a shaky click
    if (!dragged.current) {
      dragged.current = true;
      paperRef.current.classList.add("is-dragging");
    }
    d.fold = Math.min(Math.max(d.rest + moved, d.rest), d.max);
    setFold(d.fold);
  };

  const onPointerUp = (e) => {
    const d = drag.current;
    if (!d || e.pointerId !== d.id) return;
    drag.current = null;
    if (!dragged.current) return; // a plain click: the link handles it
    if (d.fold > d.max * TURN_AT) {
      turn();
    } else {
      // not far enough: the corner falls back into place
      paperRef.current.classList.remove("is-dragging");
      paperRef.current.style.removeProperty("--fold");
    }
  };

  const onClick = (e) => {
    // ctrl/cmd/shift-click: let the browser open it in a new tab or window
    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    if (dragged.current) {
      dragged.current = false; // that was the end of a drag
      return;
    }
    turn();
  };

  return (
    <div className="paper" ref={paperRef}>
      {/* the page's shadow, cut to the same shape as the page */}
      <div className="paper-shadow" aria-hidden="true">
        <div />
      </div>
      {children}
      {next && (
        <>
          {/* the next page, showing through where the corner is folded */}
          <div className="page-turn-under" aria-hidden="true">
            <span>
              <span className="page-turn-name">{next.title} </span>→
            </span>
          </div>
          <Link
            className="page-turn"
            to={next.to}
            aria-label={`next project: ${next.title}`}
            draggable="false"
            onClick={onClick}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
          >
            {/* the back of this page, folded over */}
            <span className="page-turn-flap" />
          </Link>
        </>
      )}
    </div>
  );
}
