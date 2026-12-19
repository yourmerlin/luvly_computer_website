# welcome to my website <3

made with love and care <3

designing software with intention, care and love

## running it

the site is react now (vite + react router)

```
npm install      # first time only
npm run dev      # opens a local version that updates as you save
npm run build    # makes the final site in dist/
npm run preview  # shows that final site locally (check this before pushing)
npm run lint     # checks the code for bugs and unused code (eslint)
npm run format   # tidies the formatting of every file (prettier)
```

- pushing to main deploys to netlify automatically (settings in `netlify.toml`)

## where things live

```
src/
  App.jsx       the pages and their urls (/, /about, /research, /play,
                /resources, /work/<project>, /research/<project>)
  pages/        one file per page
    Home.jsx        intro + the work project cards
    ProjectPage.jsx one project's own page (wraps ProjectDetail)
    About.jsx, Research.jsx, Play.jsx, Resources.jsx
  components/
    ProjectCard.jsx     the cards on home + research (home: sliding carousel)
    ProjectDetail.jsx   a project's write-up: label | text sections, carousels
    ModelViewer.jsx     a spinnable 3D model (.glb)
    ModelGallery.jsx    a picture that opens a window of 3D models to flip through
    InteractivePiece.jsx  a whole built site shown as a preview + full screen
    PopupWindow.jsx     pop-up windows, zooming in on a piece, alt text lookup
    Nav, Footer, Page, Cursor, CursorTrail, PixelRipple, DitherBackground,
    AsciiProfile, TypeText, ScrambleLink, InterestsGraph   look + feel bits
  data/         the content (edit these, not the components)
    work.json       work projects (home page + /work/<project>)
    research.json   research projects
    play.json       the play page folders and their pieces
    alt.json        alt text for every image, keyed by its path
    researchGraph.js  the boxes + arrows on the research page
  styles/       one stylesheet per area, loaded in order by index.css.
                each file keeps its phone / touch-screen rules at its bottom
    reset.css         loaded first (once) so every browser starts from the
                      same blank defaults
    base.css          fonts, colors, page basics, tags
    effects.css       cursor, backgrounds, the page-load blur + welcome
    nav.css           nav bar + footer
    about.css, home.css, play.css            one per page
    project-card.css  the cards (+ their small pop-up)
    popup.css         pop-up windows + the zoomed view
    project-page.css  a project's own page
    model-viewer.css, interactive.css        3D models, interactive pieces
  assets/       images bundled into the code (the wand cursor)

public/         served as-is; paths in the json are relative to here
  main_imgs/    favicon, profile photo, background cloud
  docs/         resume.pdf goes here (linked from the about page)
  work_imgs/    one folder per project, e.g. then_i_break/
                  process_imgs/, reflection_imgs/   media for those sections
                  models/                            .glb models (ModelGallery)
                  theni_visualization/               the built data visualization
  research_imgs/
  play_imgs/    one folder per play category (design, paintings, ...)
  experiments_imgs/
```
