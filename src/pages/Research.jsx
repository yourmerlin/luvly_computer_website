import Page from "../components/Page.jsx";
import ProjectCard from "../components/ProjectCard.jsx";
import projects from "../data/research.json";
import { useRestoreListScroll } from "../projectPath.js";

export default function Research() {
  useRestoreListScroll();
  return (
    <Page title="research">
      <main className="project-list">
        {/* the same cards as the home page: title + tags, then the picture */}
        {projects.map((project) => (
          <div className="card-reveal" key={project.title}>
            <ProjectCard project={project} detailed compact base="/research" />
          </div>
        ))}
      </main>
    </Page>
  );
}
