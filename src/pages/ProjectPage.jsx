import { useEffect } from "react";
import {
  Link,
  Navigate,
  useNavigate,
  useParams,
  useLocation,
} from "react-router";
import Page from "../components/Page.jsx";
import ProjectDetail from "../components/ProjectDetail.jsx";
import BackToTop from "../components/BackToTop.jsx";
import PageTurn from "../components/PageTurn.jsx";
import { projectPath, slugFor } from "../projectPath.js";

export default function ProjectPage({ projects, backTo, backLabel }) {
  const { slug } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const project = projects.find((p) => slugFor(p) === slug);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [slug]);

  if (!project) return <Navigate to={backTo} replace />;

  // the next project in the same list (after the last one: back to the first)
  const index = projects.indexOf(project);
  const nextProject = projects[(index + 1) % projects.length];
  const base = location.pathname.replace(/\/[^/]*$/, ""); // "/work", "/research"
  const next =
    projects.length > 1
      ? { title: nextProject.title, to: projectPath(nextProject, base) }
      : null;

  // came here from the list? going back returns to the same spot in it.
  // opened straight from a link? there's no "back", so go to the list.
  const cameFromSite = location.key !== "default";
  const goBack = (event) => {
    if (cameFromSite) {
      event.preventDefault();
      navigate(-1);
    }
  };

  return (
    <Page title={`${project.title} · Merlin Enriquez`}>
      <main className="project-page-wrap">
        <Link className="project-page-back" to={backTo} onClick={goBack}>
          ← {backLabel}
        </Link>
        {/* key: a fresh sheet of paper for every project */}
        <PageTurn key={slug} next={next}>
          <ProjectDetail project={project} />
        </PageTurn>
        <BackToTop />
      </main>
    </Page>
  );
}
