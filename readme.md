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
  pages/        one file per page (Home, Work, Play, Research, ...)
  components/   shared bits: nav, footer, cursor, dither bg, carousel, pop-ups
  data/         the content: work.json, experiments.json, play.json,
                research.json, alt.json (alt text for every image)
  styles/       reset.css + styles.css
  assets/       images bundled into the code (the wand cursor)

public/         served as-is, paths in the json are relative to here
  main_imgs/    favicon, profile photo, background cloud
  docs/         resume.pdf (linked from the about page)
  work_imgs/    one folder per project
  experiments_imgs/
  play_imgs/    one folder per play category (design, paintings, ...)
  research_imgs/
```

- adding a project: add an entry to the right json in `src/data/`, put its
  media in a folder under `public/`, and give each image alt text in `alt.json`
- each project can have a `links` (live site) and a `github` (code) url;
  leave either as `""` and its button just doesn't show
- new file and folder names: lowercase with underscores, no spaces
