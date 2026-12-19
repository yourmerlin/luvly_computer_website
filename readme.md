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

## how the site works

- **colors + themes**: two colors only, blue `#0005d0` and white. the page
  uses `--bg-color` / `--text-color`; cards, project pages, the about card,
  the terminal and pop-ups use `--card-bg` / `--card-text`, which are always
  the opposite of the page. the theme toggle (☽ / ✹) swaps both
  (`html.light-mode` in `styles/base.css`)
- **nav**: a row of tabs (`Nav.jsx`). the current page's tab is open; a
  project's page counts as the tab it came from
- **home + research**: punch-card shaped cards (`ProjectCard.jsx`, corner cut
  - first row of holes, a css mask in `project-card.css`). hovering slides
    through the project's reflection media
- **project pages**: a sheet of paper (`PageTurn.jsx`). drag (or click) the
  folded bottom-right corner to turn to the next project in the same list.
  turning replaces the page in the history, so "back" always returns to
  the list
- **about**: a card with the typed name, the portrait that pixelates into
  binary (`LivePortrait.jsx`), draggable notes (`CalloutStage.jsx`), the bio
  with highlighted words, and the interests graph
- **play**: asks "software mode or regular?" first.
  - software: a pretend terminal (`Terminal.jsx`): `ls`, `cd`, `open`,
    `find`, `help`... across `work/`, `research/` and the play folders
  - regular: the folders (`play.json`) stacked like file folders
    (`FileDrawer.jsx`), each a box with its name on a wide tab, numbered
    in order, as wide as the nav with tabs the nav's size. hover, scroll
    or ↑ ↓ flips through them: the current one lifts and glows pink.
    click one and it opens right there, its box growing to fit its
    pieces + connector lines (`FolderWeb.jsx`) and pushing the folders
    below it down. click its tab again or press esc to close it
  - background: `DitherBackground.jsx`, pixels that are born blurry,
    sharpen, fade out and get deleted (max 700 alive, 30fps, paused when
    the tab is hidden). born where a drifting cloud passes an 8x8 bayer
    check, so together they read as a moving dither
- **webcam punch card** (`/play/punchcard`, also `open punchcard.exe` in the
  terminal): the camera or a photo turned into a 160 × 80-hole punch card.
  settings: your name (printed on it), punch amount, zoom, bayer dither
  size (none / 8 / 16 / 32 / 64), what fills the holes (see-through, a color,
  or the picture's own pixels) and invert. downloads as an svg (the card is
  one vector shape) or a png, with "made by @luvlycomputer" in the corner.
  all in the browser, nothing uploaded. page in `pages/PunchCard.jsx`, the
  drawing in `punchcard.js`
- **motion**: hovers and presses use one spring curve, like apple's
  interfaces (`--spring` + `--spring-time` in `styles/base.css`).
  everything that moves checks "reduce motion" in the
  computer's settings and stays still for people who turned it on
- **full-screen windows** (3D models, interactive pieces, zoomed pictures)
  are drawn at the end of `<body>` (react portals) so the paper page shape
  can't trap them

## where things live

```
src/
  App.jsx       the pages and their urls (/, /about, /research, /play,
                /resources, /work/<project>, /research/<project>)
  main.jsx      starts the app, loads styles/index.css
  theme.jsx     light / dark mode (remembered in localStorage)
  projectPath.js  a project's url, and keeping the list's scroll spot
  windowOpen.js   the mac-style "window opening" outline animation
  punchcard.js    draws the webcam punch card (sampling, holes, printing)
  asset.js        turns a public/ path into a real url
  pages/        one file per page
    Home.jsx        intro (retyping roles) + the work cards
    Research.jsx    the research cards
    ProjectPage.jsx one project's own page (paper + ProjectDetail)
    About.jsx       the about card
    Play.jsx        the mode question, terminal or folders
    PunchCard.jsx   the webcam punch card (/play/punchcard)
    Resources.jsx
  components/
    ProjectCard.jsx     the punch cards on home + research
    ProjectDetail.jsx   a project's write-up: label | text sections, carousels
    PageTurn.jsx        the paper page + its draggable folded corner
    BackToTop.jsx       "↑ top" on project pages
    ModelViewer.jsx     a spinnable 3D model (.glb)
    ModelGallery.jsx    a picture that opens a window of 3D models to flip through
    InteractivePiece.jsx  a whole built site shown as a preview + full screen
    PopupWindow.jsx     pop-up windows, zooming in on a piece, alt text lookup
    Terminal.jsx        the play page's software mode
    FileDrawer.jsx      the play page's regular mode (the drawer)
    FolderWeb.jsx       a folder's pieces as a web with connector lines
    LivePortrait.jsx, CalloutStage.jsx, InterestsGraph.jsx   about page
    Nav, Footer, Page   every page's frame
    PageReveal          the first-load blur + "welcome to my {hello world}"
    TypeText, RetypeText, ScrambleText, ScrambleLink   text that types /
                        retypes / scrambles
    AsciiProfile        the photo drawn in 0s and 1s
    Cursor, CursorTrail, PixelRipple, DitherBackground   look + feel bits
  data/         the content (edit these, not the components)
    work.json       work projects (home page + /work/<project>)
    research.json   research projects (/research/<project>)
    play.json       the play page folders and their pieces
    alt.json        alt text for every image, keyed by its path
    experiments.json  older experiments (not on a page right now)
  styles/       one stylesheet per area, loaded in order by index.css.
                each file keeps its phone / touch-screen rules at its bottom
    reset.css         loaded first (once) so every browser starts from the
                      same blank defaults
    base.css          fonts, the two colors + card colors, typed text, tags
    effects.css       cursor, the page-load blur + welcome
    nav.css           the tabs + footer
    about.css, home.css, play.css,           one per page (play.css has
    punchcard.css                            the terminal too)
    project-card.css  the punch cards (+ their small pop-up)
    popup.css         pop-up windows + the zoomed view
    project-page.css  a project's own page, the paper + folded corner
    model-viewer.css, interactive.css        3D models, interactive pieces
  assets/       images bundled into the code (the wand cursor)

public/         served as-is; paths in the json are relative to here
  main_imgs/    favicon, profile photo
  docs/         resume.pdf goes here (linked from the about page)
  work_imgs/    one folder per project, e.g. then_i_break/
                  process_imgs/, reflection_imgs/   media for those sections
                  models/                            .glb models (ModelGallery)
                  theni_visualization/               the built data visualization
  research_imgs/
  play_imgs/    one folder per play category (design, paintings, ...)
  experiments_imgs/

```
