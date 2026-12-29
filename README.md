# English Lessons Hub

A static lessons hub for GitHub Pages, built with HTML, CSS, and vanilla
JavaScript. There is no build step or external npm dependency.

## Add a lesson for a student

1. On GitHub, open `lessons/<student-name>/` (create the folder if needed).
2. Choose **Add file** or **Upload files** and add a self-contained HTML lesson.
   Name it `YYYY-MM-DD_lesson-name.html`, for example
   `2026-01-12_past-simple.html`.
3. Commit the change to `main`.

GitHub Actions discovers student folders and lessons and updates the generated
`js/data.js` index automatically. A lesson's title comes from its HTML `<title>`
when present, otherwise from its filename. If the filename has no date prefix,
the index uses the UTC date when it runs.

Students enter their folder name (or the name with spaces) on the home page.
The hub matches it without regard to case and remembers the last student on
that device. A student dashboard can also be opened directly with
`#u=<student-slug>`.

To publish, enable GitHub Pages for the branch and folder containing
`index.html` (usually the root of `main`). All paths are relative for
repository-subpath compatibility. These student folders are not private:
content published by GitHub Pages is public.

## Teacher deployment checklist

- [ ] In **Settings → Actions → General → Workflow permissions**, select **Read
  and write permissions** so the lesson-index workflow can commit `js/data.js`.
- [ ] In **Settings → Pages**, confirm Pages is serving the `main` branch from
  `/(root)`.
- [ ] After adding a lesson, check that **Build lesson index** completes in the
  Actions tab.
