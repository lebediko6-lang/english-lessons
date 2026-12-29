# English Lessons Hub

A static lessons hub for GitHub Pages, built with HTML, CSS, and vanilla
JavaScript. There is no build step or external npm dependency.

## Add a lesson for a student

1. On GitHub, open `lessons/<student-name>/` (create the folder if needed).
2. Choose **Add file** or **Upload files** and add a self-contained HTML lesson.
   Any `.html` filename is indexed. For example, use `001_topic.html`,
   `002-grammar.html`, or `past-simple.html`. A leading number sorts lessons
   numerically; other filenames sort naturally.
3. Commit the change to `main`.

GitHub Actions discovers student folders and lessons and updates the generated
`js/data.js` index automatically. A lesson's title comes from its HTML `<title>`
when present, otherwise from its filename. To set a lesson date, add
`<meta name="lesson-date" content="YYYY-MM-DD">` in the HTML `<head>`. Without
that metadata, the index uses the file's latest Git commit date, falling back
to its filesystem modification date when Git history is unavailable.

Students enter their folder name on the home page; there is no public student
directory. Matching ignores case, spaces, and hyphens. Optional login aliases
can be mapped to folder slugs in the `aliases` object in
`scripts/generate-index.js`. The hub remembers the last student on that device.
A dashboard can also be opened directly with `#u=<student-slug>`.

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
