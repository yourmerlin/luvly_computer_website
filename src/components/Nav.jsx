import { Link, useLocation } from "react-router";
import { useTheme } from "../theme.jsx";
import ScrambleLink from "./ScrambleLink.jsx";

// the pages as tabs. `match` says which pages count as inside that tab
// (a project's own page sits under the tab it was opened from)
const TABS = [
  {
    to: "/",
    label: "𐙚",
    name: "home",
    match: (path) => path === "/" || path.startsWith("/work"),
  },
  { to: "/about", label: "about", match: (path) => path.startsWith("/about") },
  {
    to: "/research",
    label: "research",
    match: (path) => path.startsWith("/research"),
  },
  { to: "/play", label: "play", match: (path) => path.startsWith("/play") },
];

// the nav: a row of tabs along a line. the current page's tab is open
// (outlined, joined to the page below); the others sit behind it and lift
// when hovered. the theme toggle is a small tab at the end.
export default function Nav({ themeToggle = true }) {
  const { theme, toggleTheme } = useTheme();
  const { pathname } = useLocation();

  return (
    <nav className="tabs-nav" aria-label="main">
      <ul className="tabs">
        {TABS.map((tab) => {
          const current = tab.match(pathname);
          const props = {
            to: tab.to,
            className: current ? "tab is-current" : "tab",
            "aria-current": current ? "page" : undefined,
          };
          return (
            <li key={tab.to}>
              {tab.name ? (
                // the bow icon: no scramble, and a real name for screen readers
                <Link {...props} aria-label={tab.name}>
                  {tab.label}
                </Link>
              ) : (
                // these scramble into binary on hover (see ScrambleLink)
                <ScrambleLink {...props} text={tab.label} />
              )}
            </li>
          );
        })}
      </ul>
      {themeToggle && (
        <button
          className="tab tab-theme"
          aria-label="toggle theme"
          onClick={toggleTheme}
        >
          {theme === "light" ? "✹" : "☽"}
        </button>
      )}
    </nav>
  );
}
