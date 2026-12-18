# welcome to my website <3

made with love and care <3

## running it

the site is react now (vite + react router)

```
npm install      # first time only
npm run dev      # opens a local version that updates as you save
npm run build    # makes the final site in dist/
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
  styles/       reset.css + styles.css (fonts are at the top of styles.css)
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

## adding or editing a project

- add an entry to `src/data/work.json` (or `research.json`), put its media in
  a folder under `public/work_imgs/`, and give each image alt text in `alt.json`
- `media` is the big piece on top (an image, gif, video or `.glb` model);
  `thumbnail` is used on the card instead when `media` is a 3D model
- `description`, `context`, `process`, `reflection` each take text and media
  (`{ "process_text": [...], "process_media": [...] }`), or `process_steps`
  where each paragraph has its own pieces
- the home card shows `media` first, then the `reflection_media` beside it
- `links` (live site) and `github` (code): leave either as `""` and its button
  just doesn't show
- `models`: a list of `.glb` files that makes the top picture open a 3D model
  gallery (see then i <br/>)
- `interactive`: a built site in `public/` shown as a live preview (see the
  data visualization in then i <br/>)
- new file and folder names: lowercase with underscores, no spaces
