# RU Course Trends

Trends in Rutgers course offerings since Spring 2021, for New Brunswick, Newark and Camden: what's offered, how it's taught, when it meets, and who teaches it.

It's an unofficial, independent project, not affiliated with or endorsed by Rutgers University. All data comes from the public [Rutgers Schedule of Classes](https://classes.rutgers.edu/soc/), through the public archive at [rutgers-soc-archive](https://github.com/dpat0103/rutgers-soc-archive).

## What's on the site

| Page | Shows |
|---|---|
| Overview | Totals for a term with changes from a year earlier, sections per term, in person vs online vs hybrid over time, a weekday × start-hour heatmap, and the subjects that grew and shrank the most |
| Subjects | Every subject with a trend sparkline, sortable by size or change |
| Subject | Sections per term, and every course in the subject with its own trend |
| Course | Credits, core codes, sections each term (including summer and winter), and which instructors taught it in which terms |
| Instructor | Terms taught, sections per term, and courses by term |
| About | Where the data comes from, how things are counted, and the data's limits |

Search finds courses (by title or number, e.g. `198:111`), subjects and instructors. Every chart has a hover tooltip and a "Show as table" view.

## How it works

It's a static site: no server and no database.

1. **The archive** ([rutgers-soc-archive](https://github.com/dpat0103/rutgers-soc-archive)) saves each term's raw Schedule of Classes file.
2. **`npm run data`** reads the archive and writes small summary JSON files to `public/data/`. It uses a local clone at `../RutgersSOCArchive` (or `ARCHIVE_DIR`) if there is one, and otherwise downloads the archive from GitHub. The generated files aren't committed.
3. **The React app** reads those files and draws the charts.

```
scripts/summarize.mjs    turns term files into summaries (pure functions, tested)
scripts/build-data.mjs   reads the archive and writes public/data/
src/stats/               data loading, charts, pages, search
src/App.tsx              page shell
```

The charts are hand-written SVG with no chart library. Their colors were checked for colorblind separation in both light and dark mode.

## Run it locally

You need Node 22+.

```powershell
npm install
```
```powershell
npm run data
```
```powershell
npm run dev
```

Then open http://localhost:5180.

Tests and type checks:

```powershell
npm test
```
```powershell
npm run typecheck
```

## Deploying

Any static host works. On Vercel:

- **Build command:** `npm run data && npm run build`
- **Output directory:** `dist`

`vercel.json` sends deep links like `/courses/01:198:111` to the app. Each deploy pulls the latest archive, so after the archive is updated, a redeploy refreshes the site.

## Limits of the data

- **There are no enrollment, capacity or waitlist numbers.** The Schedule of Classes doesn't publish them.
- **Upcoming terms are incomplete.** They're listed before most instructors (and some courses) are added, so pages default to the current term.
- **Instructor names are as Rutgers lists them.** Two people with the same name are combined, and one person listed two ways shows up twice.
- **Some subject changes are renumbering**, such as Social Work moving from 910 to 912 and 913.

## License

The code is MIT licensed. The course data belongs to Rutgers, The State University of New Jersey.
