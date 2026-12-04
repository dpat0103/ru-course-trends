import { useId, useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { useCampus } from "./campus";
import { useSearchIndex } from "./data";
import { courseUrl, instructorUrl, personName, subjectUrl } from "./format";

interface Result {
  kind: "Subject" | "Course" | "Instructor";
  label: string;
  detail: string;
  href: string;
}

const rank = (text: string, q: string) => (text.startsWith(q) ? 0 : 1);

export function Search() {
  const { campus } = useCampus();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [wanted, setWanted] = useState(false);
  const index = useSearchIndex(campus, wanted);
  const navigate = useNavigate();
  const listId = useId();

  const results = useMemo<Result[]>(() => {
    const q = query.trim().toLowerCase();
    if (!index.data || q.length < 2) return [];
    // "198:111", "01:198:111" and "198111" all find Intro to CS.
    const digits = q.replace(/[^0-9]/g, "");
    const subjects = index.data.subjects
      .filter(([code, name]) => name.toLowerCase().includes(q) || code === q)
      .sort((a, b) => rank(a[1].toLowerCase(), q) - rank(b[1].toLowerCase(), q))
      .slice(0, 3)
      .map(([code, name]) => ({ kind: "Subject" as const, label: name, detail: code, href: subjectUrl(code) }));
    const courses = index.data.courses
      .filter(([code, title]) => title.toLowerCase().includes(q) || (digits.length >= 3 && code.replace(/:/g, "").includes(digits)))
      .sort((a, b) => rank(a[1].toLowerCase(), q) - rank(b[1].toLowerCase(), q))
      .slice(0, 6)
      .map(([code, title]) => ({ kind: "Course" as const, label: title || code, detail: code, href: courseUrl(code) }));
    const upper = q.toUpperCase();
    const people = index.data.instructors
      .filter((name) => name.includes(upper))
      .sort((a, b) => rank(a, upper) - rank(b, upper))
      .slice(0, 4)
      .map((name) => ({ kind: "Instructor" as const, label: personName(name), detail: name, href: instructorUrl(name) }));
    return [...subjects, ...courses, ...people];
  }, [index.data, query]);

  const go = (result: Result | undefined) => {
    if (!result) return;
    navigate(result.href);
    setOpen(false);
    setQuery("");
  };

  return (
    <div className="search">
      <input
        type="search"
        role="combobox"
        aria-expanded={open && results.length > 0}
        aria-controls={listId}
        aria-label="Search courses, subjects and instructors"
        placeholder="Search courses, subjects, instructors"
        value={query}
        onFocus={() => {
          setWanted(true);
          setOpen(true);
        }}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onChange={(e) => {
          setQuery(e.target.value);
          setActive(0);
          setOpen(true);
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") setActive((a) => Math.min(results.length - 1, a + 1));
          else if (e.key === "ArrowUp") setActive((a) => Math.max(0, a - 1));
          else if (e.key === "Enter") go(results[active]);
          else if (e.key === "Escape") setOpen(false);
          else return;
          e.preventDefault();
        }}
      />
      {open && query.trim().length >= 2 && (
        <ul className="search-results" id={listId} role="listbox">
          {index.isPending && <li className="muted">Loading…</li>}
          {index.data && results.length === 0 && <li className="muted">No matches</li>}
          {results.map((r, i) => (
            <li
              key={r.href}
              role="option"
              aria-selected={i === active}
              onPointerEnter={() => setActive(i)}
              onPointerDown={(e) => {
                e.preventDefault();
                go(r);
              }}
            >
              <span className="kind">{r.kind}</span>
              <span className="result-label">{r.label}</span>
              <span className="code">{r.detail}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
