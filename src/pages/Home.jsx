import { useEffect, useState } from "react";
import { useRestoreListScroll } from "../projectPath.js";
import Page from "../components/Page.jsx";
import ProjectCard from "../components/ProjectCard.jsx";
import AsciiProfile from "../components/AsciiProfile.jsx";
import TypeText from "../components/TypeText.jsx";
import projects from "../data/work.json";

const TABS = ["all", "artsy", "techy", "design"];

// the cards wait for the tagline to finish typing, then fade in, but only
// the first time Home shows in a visit. coming back to it (e.g. the back
// button from a project) shows them right away.
let introPlayed = false;

export default function Home() {
  const [tab, setTab] = useState("all");
  const [skipIntro] = useState(() => introPlayed);
  const [typed, setTyped] = useState(false);
  // "" = show right away, then hidden while the tagline types, then fading in
  const introClass = skipIntro
    ? ""
    : typed
      ? "cards-revealing"
      : "cards-waiting";
  useEffect(() => {
    introPlayed = true;
  }, []);

  // coming back from a project page: return to the same spot in the list
  useRestoreListScroll();
  const visible = projects.filter(
    (project) => tab === "all" || project.categories.includes(tab),
  );

  return (
    <Page title="Merlin Enriquez">
      <section className="work-intro">
        <AsciiProfile />
        <div className="work-intro-text">
          <h2>C:\Merlin\Enriquez</h2>
          <h4>
            &gt; is a [creative technologist],
            <br />
            [design engineer],[frontend developer],[hci researcher],[STEM
            educator]
            <br />
            <br />
            <TypeText
              text="> building technology that holds you with care"
              onDone={() => setTyped(true)}
            />
          </h4>
        </div>
      </section>
      {/* fades in with the cards (right before them); the arrow pulses so
          people know to scroll */}
      <section className={`scroll-hello ${introClass}`}>
        <h2>explore my ("hello world")</h2>
        <h3 className="scroll-arrow" aria-hidden="true">
          🡣
        </h3>
      </section>

      {/* on first load the cards stay hidden until the tagline is typed,
          then fade up one by one (.cards-waiting / .cards-revealing in
          styles.css). they keep their space while hidden, so nothing jumps. */}
      <main
        className={`project-list ${introClass}`}
      >
        {visible.map((project, i) => (
          <div
            className="card-reveal"
            key={project.title}
            style={{ "--i": Math.min(i, 8) }}
          >
            <ProjectCard project={project} detailed />
          </div>
        ))}
      </main>
    </Page>
  );
}
