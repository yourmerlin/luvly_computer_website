import { useState } from "react";
import { useRestoreListScroll } from "../projectPath.js";
import Page from "../components/Page.jsx";
import ProjectCard from "../components/ProjectCard.jsx";
import AsciiProfile from "../components/AsciiProfile.jsx";
import TypeText from "../components/TypeText.jsx";
import projects from "../data/work.json";

export default function Home() {
  const [tab, setTab] = useState("all");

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
            <TypeText text="> building technology that holds you with care" />
          </h4>
        </div>
      </section>
      {/* the arrow pulses so people know to scroll */}
      <section className="scroll-hello">
        <h3 className="scroll-arrow" aria-hidden="true">
          🡣
        </h3>
      </section>

      <main className="project-list">
        {visible.map((project) => (
          <div className="card-reveal" key={project.title}>
            <ProjectCard project={project} detailed compact />
          </div>
        ))}
      </main>
    </Page>
  );
}
