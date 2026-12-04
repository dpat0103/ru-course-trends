// Pure functions that turn Schedule of Classes term files into the site's
// summary files. No file or network access here, so they're easy to test.

export const CAMPUSES = { NB: "New Brunswick", NK: "Newark", CM: "Camden" };
export const SEASONS = { 0: "Winter", 1: "Spring", 7: "Summer", 9: "Fall" };
export const DAYS = "MTWHF";
export const FIRST_HOUR = 7; // meeting-time grid columns: 7 AM .. 10 PM starts
export const LAST_HOUR = 22;
export const DELIVERY = ["inPerson", "online", "hybrid", "noRoom", "arranged"];

/** Compare by UTF-16 code unit, element by element for arrays, like Python's sorted(). */
export function compare(a, b) {
  if (Array.isArray(a)) {
    for (let i = 0; i < Math.min(a.length, b.length); i++) {
      const c = compare(a[i], b[i]);
      if (c) return c;
    }
    return a.length - b.length;
  }
  return a < b ? -1 : a > b ? 1 : 0;
}

export function isOnline(meeting) {
  return meeting.campusLocation === "O" || meeting.meetingModeCode === "90" || meeting.campusName === "ONLINE";
}

/** A campus alone isn't enough: in Spring 2021 remote classes still listed a campus, but no building. */
export function isPhysical(meeting) {
  return !isOnline(meeting) && Boolean(meeting.buildingCode);
}

/** Classify a section as in person, online, hybrid, timed with no room, or by arrangement. */
export function delivery(section) {
  const meetings = section.meetingTimes ?? [];
  const locations = new Set((section.sectionCampusLocations ?? []).map((l) => l.code));
  const remoteNote = (section.commentsText ?? "").toLowerCase().includes("remote instruction");
  const online = meetings.some(isOnline) || locations.has("O") || remoteNote;
  const physical = meetings.some(isPhysical);
  if (online && physical) return "hybrid";
  if (online) return "online";
  if (physical) return "inPerson";
  if (meetings.some((m) => m.startTimeMilitary)) return "noRoom";
  return "arranged";
}

export function instructors(section) {
  const names = (section.instructors ?? []).map((i) => (i.name ?? "").trim()).filter(Boolean);
  return [...new Set(names)].sort(compare);
}

export function shardLetter(name) {
  const first = name.charAt(0).toUpperCase();
  return first >= "A" && first <= "Z" ? first : "_";
}

const termKey = (entry) => `${entry.year}-${entry.term}`;

/**
 * Summarize one campus. `terms` is [{ year, term, courses }] oldest first, where
 * courses is the parsed term file. Returns { files: { relativePath: value }, info }.
 */
export function summarizeCampus(campus, terms) {
  const overviewTerms = [];
  const heat = {};
  const subjects = new Map();
  const courses = new Map(); // subject -> Map(code -> record)
  const taught = new Map();

  for (const entry of terms) {
    const key = termKey(entry);
    const data = entry.courses;
    const grid = [...DAYS].map(() => new Array(LAST_HOUR - FIRST_HOUR + 1).fill(0));
    const mix = Object.fromEntries(DELIVERY.map((d) => [d, 0]));
    const people = new Set();
    const levels = {};
    let unassigned = 0;
    let sectionTotal = 0;
    const subjectCodes = new Set();

    for (const course of data) {
      const code = course.courseString;
      const subject = course.subject;
      subjectCodes.add(subject);
      const sections = course.sections ?? [];
      const level = course.level || "?";
      levels[level] = (levels[level] ?? 0) + sections.length;
      sectionTotal += sections.length;

      if (!subjects.has(subject)) {
        subjects.set(subject, { code: subject, name: course.subjectDescription || subject, sections: {}, courses: {} });
      }
      const subj = subjects.get(subject);
      subj.sections[key] = (subj.sections[key] ?? 0) + sections.length;
      subj.courses[key] = (subj.courses[key] ?? 0) + 1;

      const courseMix = Object.fromEntries(DELIVERY.map((d) => [d, 0]));
      const coursePeople = new Map(); // name -> sections taught
      for (const section of sections) {
        const kind = delivery(section);
        mix[kind] += 1;
        courseMix[kind] += 1;
        const names = instructors(section);
        if (!names.length) unassigned += 1;
        for (const name of names) {
          people.add(name);
          coursePeople.set(name, (coursePeople.get(name) ?? 0) + 1);
        }
        for (const meeting of section.meetingTimes ?? []) {
          const day = meeting.meetingDay;
          const start = meeting.startTimeMilitary ?? "";
          if (day && DAYS.includes(day) && /^\d{4}$/.test(start)) {
            const hour = Number(start.slice(0, 2));
            if (hour >= FIRST_HOUR && hour <= LAST_HOUR) grid[DAYS.indexOf(day)][hour - FIRST_HOUR] += 1;
          }
        }
      }

      if (!courses.has(subject)) courses.set(subject, new Map());
      const bySubject = courses.get(subject);
      if (!bySubject.has(code)) bySubject.set(code, { code, terms: {} });
      const record = bySubject.get(code);
      // Later terms overwrite descriptive fields, so the latest wording wins.
      record.title = (course.expandedTitle || course.title || "").trim();
      record.level = course.level ?? null;
      record.credits = course.credits ?? null;
      record.core = [...new Set((course.coreCodes ?? []).map((c) => c.coreCode).filter(Boolean))].sort(compare);
      record.terms[key] = {
        s: sections.length,
        i: [...coursePeople.entries()].sort(compare),
        d: DELIVERY.map((d) => courseMix[d]),
      };
      for (const [name, count] of coursePeople) {
        if (!taught.has(name)) taught.set(name, []);
        taught.get(name).push([key, code, record.title, count]);
      }
    }

    heat[key] = grid;
    overviewTerms.push({
      key,
      courses: data.length,
      sections: sectionTotal,
      subjects: subjectCodes.size,
      instructors: people.size,
      unassigned,
      undergrad: levels.U ?? 0,
      graduate: levels.G ?? 0,
      delivery: mix,
    });
  }

  const files = {};
  files[`${campus}/overview.json`] = {
    terms: overviewTerms,
    heat: { days: [...DAYS], firstHour: FIRST_HOUR, lastHour: LAST_HOUR, grid: heat },
  };
  files[`${campus}/subjects.json`] = { subjects: [...subjects.values()].sort((a, b) => compare(a.code, b.code)) };
  for (const [subject, records] of courses) {
    files[`${campus}/subject/${subject}.json`] = {
      code: subject,
      name: subjects.get(subject).name,
      courses: [...records.values()].sort((a, b) => compare(a.code, b.code)),
    };
  }
  const shards = {};
  for (const [name, rows] of taught) {
    const letter = shardLetter(name);
    shards[letter] ??= {};
    shards[letter][name] = rows.sort(compare);
  }
  for (const [letter, shard] of Object.entries(shards)) files[`${campus}/instructors/${letter}.json`] = shard;
  files[`${campus}/search.json`] = {
    courses: [...courses.values()].flatMap((records) => [...records.values()].map((c) => [c.code, c.title])).sort(compare),
    subjects: [...subjects.values()].map((s) => [s.code, s.name]).sort(compare),
    instructors: [...taught.keys()].sort(compare),
  };

  return { files, info: { code: campus, name: CAMPUSES[campus], terms: overviewTerms.map((t) => t.key) } };
}

export function termInfo(entry) {
  return {
    key: termKey(entry),
    year: entry.year,
    term: entry.term,
    season: SEASONS[entry.term],
    label: `${SEASONS[entry.term]} ${entry.year}`,
    fetchedAt: entry.updated_at,
  };
}
