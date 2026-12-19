import { useRestoreListScroll } from "../projectPath.js";
import Page from "../components/Page.jsx";
import ProjectCard from "../components/ProjectCard.jsx";
import AsciiProfile from "../components/AsciiProfile.jsx";
import TypeText from "../components/TypeText.jsx";
import RetypeText from "../components/RetypeText.jsx";

const ROLES = [
  "creative technologist",
  "design engineer",
  "hci researcher",
  "STEM educator",
  "software engineer",
  "product designer",
];
import projects from "../data/work.json";

export default function Home() {
  useRestoreListScroll();

  return (
    <Page title="Merlin Enriquez">
      <section className="work-intro">
        <AsciiProfile />
        <div className="work-intro-text">
          <h2>C:\Merlin\Enriquez</h2>
          <h4>
            &gt; is a [<RetypeText words={ROLES} separator="], [" />]
            <TypeText text="> building technology & systems that holds you with care" />
          </h4>
        </div>
      </section>
      <main className="project-list">
        {projects.map((project) => (
          <div className="card-reveal" key={project.title}>
            <ProjectCard project={project} detailed compact />
          </div>
        ))}
      </main>
    </Page>
  );
}
