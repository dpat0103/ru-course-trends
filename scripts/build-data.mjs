// Build public/data/ from the Schedule of Classes archive.
//
// Reads the archive from a local clone when one exists (ARCHIVE_DIR, or
// ../RutgersSOCArchive), otherwise downloads it from the public GitHub repo.
// So `npm run data` works the same on a laptop and in a hosting build.
//
//   npm run data
//   ARCHIVE_DIR=D:/soc-archive npm run data

import { existsSync } from "node:fs";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";
import { CAMPUSES, summarizeCampus, termInfo } from "./summarize.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "public", "data");
const ARCHIVE_URL = process.env.ARCHIVE_URL ?? "https://raw.githubusercontent.com/dpat0103/rutgers-soc-archive/main";
const localDir = process.env.ARCHIVE_DIR ?? join(ROOT, "..", "RutgersSOCArchive");
const local = existsSync(join(localDir, "manifest.json"));

async function read(path) {
  if (local) return readFile(join(localDir, path));
  for (let attempt = 1; ; attempt++) {
    const response = await fetch(`${ARCHIVE_URL}/${path}`);
    if (response.ok) return Buffer.from(await response.arrayBuffer());
    if (attempt === 3) throw new Error(`${path}: HTTP ${response.status}`);
    await new Promise((r) => setTimeout(r, 1000 * attempt));
  }
}

async function main() {
  console.log(`Archive: ${local ? localDir : ARCHIVE_URL}`);
  const manifest = JSON.parse((await read("manifest.json")).toString("utf8"));
  const entries = Object.values(manifest.files).sort((a, b) => a.year - b.year || a.term - b.term);

  // Load every term file, a few at a time.
  const courses = new Map();
  const queue = [...entries];
  await Promise.all(
    Array.from({ length: 8 }, async () => {
      for (let entry = queue.shift(); entry; entry = queue.shift()) {
        courses.set(entry.path, JSON.parse(gunzipSync(await read(entry.path)).toString("utf8")));
      }
    }),
  );

  await rm(OUT, { recursive: true, force: true });
  const write = async (path, value) => {
    const file = join(OUT, path);
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, JSON.stringify(value));
  };

  const campuses = [];
  const terms = new Map();
  let count = 0;
  for (const campus of Object.keys(CAMPUSES)) {
    const mine = entries.filter((e) => e.campus === campus);
    if (!mine.length) continue;
    for (const e of mine) terms.set(`${e.year}-${e.term}`, termInfo(e));
    const { files, info } = summarizeCampus(
      campus,
      mine.map((e) => ({ year: e.year, term: e.term, courses: courses.get(e.path) })),
    );
    for (const [path, value] of Object.entries(files)) await write(path, value);
    count += Object.keys(files).length;
    campuses.push(info);
    console.log(`${campus}: ${mine.length} terms`);
  }

  await write("meta.json", {
    generatedAt: new Date().toISOString().replace(/\.\d+Z$/, "Z"),
    source: "https://classes.rutgers.edu/soc/",
    archive: "https://github.com/dpat0103/rutgers-soc-archive",
    campuses,
    terms: [...terms.values()].sort((a, b) => a.year - b.year || a.term - b.term),
  });
  console.log(`Wrote ${count + 1} files to public/data/`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
