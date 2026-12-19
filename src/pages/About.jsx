import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import Page from "../components/Page.jsx";
import InterestsGraph from "../components/InterestsGraph.jsx";
import TypeText from "../components/TypeText.jsx";
import LivePortrait from "../components/LivePortrait.jsx";
import CalloutStage from "../components/CalloutStage.jsx";
// importing the pdf makes the build include it and gives back its url
import resumePdf from "../assets/merlinEnriquez_Resume_2027.pdf";

const LINKS = [
  {
    label: "susanaecollege@gmail.com",
    href: "mailto:senrique@andrew.cmu.edu",
    copy: "susanaecollege@gmail.com",
  },
  { label: "linkedin", href: "https://www.linkedin.com/in/senrique/" },
  { label: "resume", href: resumePdf, newTab: true },
  { label: "github", href: "https://github.com/yourmerlin" },
  { label: "instagram", href: "https://www.instagram.com/luvlycomputer/" },
  { label: "substack", href: "https://substack.com/@iluvmycomputer" },
];

function CopyLink({ link }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef(null);
  const copy = async (event) => {
    event.preventDefault();
    try {
      await navigator.clipboard.writeText(link.copy);
      setCopied(true);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      window.location.href = link.href;
    }
  };
  return (
    <a href={link.href} onClick={copy} title="click to copy">
      🡥 {copied ? "copied!" : link.label}
      {/* screen readers hear that it was copied */}
      <span className="visually-hidden" aria-live="polite">
        {copied ? "email address copied" : ""}
      </span>
    </a>
  );
}

function Keyword({ children, order = 0 }) {
  const ref = useRef(null);
  const [lit, setLit] = useState(false);
  useEffect(() => {
    const seen = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setLit(true);
        seen.disconnect();
      }
    });
    seen.observe(ref.current);
    return () => seen.disconnect();
  }, []);
  return (
    <mark
      ref={ref}
      className={lit ? "about-keyword is-lit" : "about-keyword"}
      style={{ "--k": order }}
    >
      {children}
    </mark>
  );
}

const NOTES = [
  {
    id: "currently",
    title: "currently",
    x: 0.56,
    y: 0.02,
    body: (
      <p>
        new media arts && human computer interaction, + minor in design @
        carnegie mellon university
      </p>
    ),
  },
  {
    id: "find-me",
    title: "find me",
    x: 0,
    y: 0.62,
    body: (
      <ul className="about-links">
        {LINKS.map((link) => (
          <li key={link.label}>
            {link.copy ? (
              <CopyLink link={link} />
            ) : (
              <a
                href={link.href}
                {...(link.newTab && {
                  target: "_blank",
                  rel: "noopener noreferrer",
                })}
              >
                🡥 {link.label}
              </a>
            )}
          </li>
        ))}
      </ul>
    ),
  },
];

export default function About() {
  return (
    <Page title="about" className="about-page">
      <main className="about-main">
        <div className="about-card">
          <h2 className="about-name">
            <TypeText text="> Merlin S. Enriquez" />
          </h2>

          <div className="about-layout">
            <CalloutStage center={<LivePortrait />} notes={NOTES} />
            <div className="about-bio">
              <p className="about-lead">
                I am a <Keyword>creative technologist</Keyword>,{" "}
                <Keyword order={1}>researcher</Keyword>, and{" "}
                <Keyword order={2}>educator</Keyword> working at the
                intersection of art && technology.
              </p>
              <p>
                I’m currently interested in researching algorithmic textiles,
                web interactivity using WebGL && computer graphics, and creating
                an open-source curriculum for learning creative technology.
              </p>
              <p>
                My background in media arts, human-computer interaction, and
                design allows me to develop systems that consider humans in
                every aspect of using and building technology. I want technology
                and computing to feel like a playground, one that puts people
                first. Through my experimental software and design projects, my
                goal is to balance play, software optimization, and
                accessibility.
              </p>
              <p>
                In my free time, I run a wearable art show called{" "}
                <a
                  href="https://www.instagram.com/haute.glue.pgh?utm_source=ig_web_button_share_sheet&vrfl=ZDNlZDc0MzIxNw=="
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Haute Glue🡥
                </a>
                , where I teach free, open-source workshops in fashion and{" "}
                <Link to="/research/turning-play-into-neuroplasticity">
                  wearable technology🡥
                </Link>{" "}
                (e-textiles). I was a{" "}
                <a
                  href="https://www.springcarnival.org/booth.shtml"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Booth🡥
                </a>{" "}
                chair for two years, where we built a temporary interactive
                house in our school’s parking lot. I’m always finding ways to
                get involved in my community and give back :-)
              </p>
              {/* the webcam punch card page (pages/PunchCard.jsx) */}
              <Link className="about-punch-link" to="/play/punchcard">
                get your personalized punch card →
              </Link>
            </div>

            {/* its own section with its own heading: the graph of what i'm
                thinking about (sits under the portrait, see about.css) */}
            <section
              className="about-interests"
              aria-labelledby="interests-heading"
            >
              <h3 id="interests-heading" className="interests-label">
                thinking about...
              </h3>
              <InterestsGraph />
            </section>
          </div>
        </div>
      </main>
    </Page>
  );
}
