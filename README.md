<p align="center">
  <p align="center"><b>trainings.lesis.lat</b></p>
  <p align="center">LESIS Trainings - applied security education</p>
</p>

---

### About

This repository contains the source code of **LESIS Trainings** (trainings.lesis.lat), the
education arm of [LESIS](https://lesis.lat).

It is a Jekyll site that shares the visual identity of the main site and adds the pieces an
education site needs. See **Identity** below before changing any styling.

### Running Locally

```bash
# Install dependencies (requires Ruby >= 2.7, Bundler and Node.js 22)
bundle install
npm ci

# Build the site into _site/, minified as in production
npm run build

# Serve it at http://127.0.0.1:4173
node tools/serve.ts
```

Scripts are written in TypeScript under `src/scripts/` and styles in Sass under `_sass/`, with
`assets/css/style.scss` as the entry point. The compiled scripts are not committed: CI
builds them before every Jekyll build.

### Project Structure

```text
├── _data/i18n/      # Translation strings, one file per locale (en.yml, pt.yml, es.yml)
├── _data/footer/    # Footer links, one file per locale
├── _includes/       # header, footer, catalog, course-card, next-cohort,
│                    # schedule-table, urls + i18n bootstrap
├── _layouts/        # default (shell), course (syllabus + sticky rail)
├── _courses/        # Course pages, one file per course per locale
├── _sass/           # Sass partials, one per site section
├── assets/          # Sass entry point, fonts and images
├── src/scripts/     # TypeScript sources, bundled by esbuild
├── tools/           # Build steps and the local preview server
├── tests/           # Unit and end-to-end tests
├── pt/              # Portuguese entry points
├── es/              # Spanish entry points
├── index.html       # Home / catalog (English)
├── courses.html     # Course index (English)
├── schedule.html    # Chronological session table (English)
└── README.md        # This file
```

### Internationalization

i18n is plugin-free so the site keeps building on GitHub Pages.

- English lives at `/`, Portuguese at `/pt/`, Spanish at `/es/`. The list of locales, in the
  order the switcher shows them, is `languages` in `_config.yml`; `default_lang` is the
  `x-default` locale.
- Every page declares `lang: <code>` in its front matter.
- `_includes/i18n.html` resolves `lang` and exposes `t`, the matching
  `_data/i18n/<lang>.yml` tree. **Include it at the top of every page and layout that renders
  translated strings** — Jekyll renders page content before the layout wraps it, so an `assign`
  in a layout is not visible to the page it wraps.
- Renderings of the same page share a `ref` (`home`, `courses`, `schedule`, or the course slug).
  `_includes/translations.html` collects them, and that one list drives the `EN`/`PT`/`ES`
  switcher, the `hreflang` and `og:locale:alternate` tags, and `sitemap.xml`. A page that exists
  in only some locales just shows fewer entries.
- Each locale file carries its URL `root`, `html_lang` (used for `lang` and `hreflang`) and
  `og_locale`.

To add a locale: drop a new `_data/i18n/<code>.yml` (copy an existing one and translate every
value), append `<code>` to `languages`, add the entry points under `/<code>/` and one
`_courses/<slug>.<code>.html` per course, each with the same `ref` as its counterparts.

Spanish copy is neutral Latin American Spanish addressed as `tú`, matching the `você` of the
Portuguese copy. Course delivery stays in Portuguese, and every Spanish course page says so.

### Adding a course

Each course is one file per locale in `_courses/`, all sharing the same `ref`. The
`course` layout renders everything from front matter, so translating a course means
translating values, never markup:

- `status` — `open`, `closed` or `soon` (drives the badge and its label)
- `meta` — rows of `{ key, value }`; `key` resolves against `meta:` in the locale file
- `sessions` — sessions, each with `modules` (`title`, `duration`, `topics`); modules are
  numbered continuously across sessions
- `audience`, `methodology`, `materials`, `prerequisites`, `requirements` — plain lists
- `instructor`, `pricing`, `location_note`, `registration_*`

The body of the file holds only prose sections (objective, overview).

**Always state the language a training is delivered in.** The `course` layout prints
`course.language_notice_html` on every course page, and the `LANGUAGE` meta row should be filled
in on every locale.

### Identity

The site uses the same identity as [lesis.lat](https://lesis.lat): the same color tokens, IBM Plex
Sans and Mono, header, buttons, closing band with archive photography, and footer. `_sass/_base.scss`,
`_header.scss`, `_band.scss` and `_footer.scss` follow the partials in `src/styles/partials/` of the
`lesis-lat.github.io` repository; when one changes there, change it here. The footer looks the same but has
its own content: catalog, courses, a few links to the main site (`_data/footer/<lang>.yml`) and contacts.

What is specific to trainings, and should stay that way:

- **Status flags**: filled for open, outlined for coming soon, muted for closed. Never a hue.
- **Next cohort**: the first open course, shown on the home page.
- **Course page**: the syllabus on the left and a sticky enrollment panel on the right, which comes
  first on small screens.
- **Syllabus**: modules numbered continuously across sessions, with the duration in mono.
- **Schedule**: every session of every course in one table.

Running text is justified with hyphenation; headings and labels are not. Labels in `_data/i18n/` are
written in sentence case, and the CSS sets capitals where the design needs them.

### Build, security and performance

`npm run build` compiles the TypeScript, runs Jekyll (which compiles the Sass) and then processes the
HTML: it is minified, CSS and JS links get a content hash, and the notice to AI agents from
`_includes/agent-notice.html` is published as base64. The Content Security Policy forbids inline
scripts and styles. Images outside the first screen use `loading="lazy"`.

`tools/` and `src/scripts/modules/` are shared with the `lesis-lat.github.io` repository.

### Tests

```bash
npm run typecheck
npm test                 # unit tests (Vitest)
npm run test:mutation    # mutation tests (Stryker)
npm run test:e2e         # end-to-end tests (Playwright), after npm run build
```

Set `PLAYWRIGHT_CHANNEL=chrome` to use an installed Chrome instead of `npx playwright install chromium`.

### Voice

The site's positioning is **practical training for people already working in the field, on niche
and specialised subjects: short programs held to a high technical bar, delivered by practitioners**.
The copy states what the training *is* — it never attacks certifications, other providers, or any
other format. Keep it that way when adding copy.

Recurring themes, all carried in `_data/i18n/*.yml` under `home`:

- learning is active — investigating, testing, failing, exploring, building
- courses are a deliberate choice, not an hour count to fill
- instructors have authority in their fields, from academia and industry

Course pages carry this voice only in shared chrome (enrollment steps, section labels). The factual body of a course — objective, syllabus, prerequisites, instructor bio — is
authored by whoever teaches it and is not rewritten into marketing voice.

Brand assets and usage rules: <https://lesis.lat/press.html>

### License

This work is licensed under [MIT License.](/LICENSE.md)
