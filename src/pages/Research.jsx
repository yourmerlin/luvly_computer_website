import Page from "../components/Page.jsx";
import ProjectCard from "../components/ProjectCard.jsx";
import InterestsGraph from "../components/InterestsGraph.jsx";
import { RESEARCH_NODES, RESEARCH_EDGES } from "../data/researchGraph.js";
import projects from "../data/research.json";
import { useRestoreListScroll } from "../projectPath.js";

// each card opens that project's own page (/research/<slug>)
export default function Research() {
  // coming back from a project page: return to the same spot in the list
  useRestoreListScroll();
  return (
    <Page title="research">
      <section className="work-header">
        <InterestsGraph
          className="research-graph"
          nodes={RESEARCH_NODES}
          edges={RESEARCH_EDGES}
          viewBox="-3 12 406 206" // centered on the boxes (x 200)
          label="my current research focuses on"
        />
      </section>
      <main className="project-list">
        {projects.map((project) => (
          <ProjectCard
            key={project.title}
            project={project}
            detailed
            base="/research"
          />
        ))}
      </main>
    </Page>
  );
}
