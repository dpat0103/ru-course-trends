import { useMemo, useState } from "react";
import { Link, useParams } from "react-router";
import { useCampus } from "../campus";
import { ColumnChart, Legend, Sparkline, TableView } from "../charts";
import { useSubject } from "../data";
import { courseUrl, fmt, shortTerm, signed , statsPath } from "../format";
import { Failed, Loading, Panel, SEASON_SLOT, Tiles, useCurrentTerm, useMainTerms } from "../ui";

export function SubjectPage() {
  const { code } = useParams();
  const { campus, info } = useCampus();
  const mainTerms = useMainTerms();
  const subject = useSubject(campus, code);
  const [filter, setFilter] = useState("");
  const [level, setLevel] = useState<"all" | "U" | "G">("all");

  const latest = useCurrentTerm();
  const first = latest ? mainTerms.find((t) => t.term === latest.term) : undefined;

  const perTerm = useMemo(
    () =>
      mainTerms.map((t) => ({
        t,
        sections: subject.data?.courses.reduce((n, c) => n + (c.terms[t.key]?.s ?? 0), 0) ?? 0,
        courses: subject.data?.courses.filter((c) => c.terms[t.key]).length ?? 0,
      })),
    [mainTerms, subject.data],
  );

  if (subject.isError) return <Failed what={`subject ${code} at ${info?.name ?? campus}`} />;
  if (!subject.data || !latest || !first) return <Loading what="this subject" />;

  const now = perTerm[perTerm.length - 1];
  const then = perTerm.find((p) => p.t.key === first.key);
  const q = filter.trim().toLowerCase();
  const courses = subject.data.courses
    .filter((c) => level === "all" || c.level === level)
    .filter((c) => !q || c.title.toLowerCase().includes(q) || c.code.includes(q))
    .map((c) => ({ c, offered: mainTerms.filter((t) => c.terms[t.key]).length, now: c.terms[latest.key]?.s ?? 0 }))
    .sort((a, b) => b.now - a.now || b.offered - a.offered || a.c.code.localeCompare(b.c.code));

  return (
    <>
      <section className="page-head">
        <p className="crumbs">
          <Link to={statsPath("/subjects")}>Subjects</Link> / {subject.data.code}
        </p>
        <h1>{subject.data.name}</h1>
      </section>

      <Tiles
        tiles={[
          { label: `Sections, ${latest.label}`, value: fmt(now.sections), tone: "accent", delta: then ? { text: `${signed(now.sections - then.sections)} since ${first.label}`, tone: now.sections > then.sections ? "up" : now.sections < then.sections ? "down" : "flat" } : undefined },
          { label: `Courses, ${latest.label}`, value: fmt(now.courses) },
          { label: "Courses ever listed", value: fmt(subject.data.courses.length), note: `since ${mainTerms[0].label}` },
        ]}
      />

      <Panel title="Sections each term">
        <Legend items={[{ name: "Fall", slot: 1 }, { name: "Spring", slot: 2 }]} />
        <ColumnChart
          ariaLabel={`${subject.data.name} sections each fall and spring term`}
          columns={perTerm.map(({ t, sections }) => ({ key: t.key, axis: shortTerm(t), label: t.label, value: sections, slot: SEASON_SLOT[t.season], series: t.season }))}
        />
        <TableView head={["Term", "Courses", "Sections"]} rows={perTerm.map(({ t, courses, sections }) => [t.label, fmt(courses), fmt(sections)])} />
      </Panel>

      <div className="filters">
        <label className="grow">
          <span>Filter courses</span>
          <input type="search" value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Title or number" />
        </label>
        <label>
          <span>Level</span>
          <select value={level} onChange={(e) => setLevel(e.target.value as typeof level)}>
            <option value="all">All courses</option>
            <option value="U">Undergraduate</option>
            <option value="G">Graduate</option>
          </select>
        </label>
        <span className="muted">{fmt(courses.length)} courses</span>
      </div>

      <div className="panel">
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col">Course</th>
                <th scope="col">Sections by term</th>
                <th scope="col">Terms offered</th>
                <th scope="col">{latest.label}</th>
              </tr>
            </thead>
            <tbody>
              {courses.map(({ c, offered, now: n }) => (
                <tr key={c.code}>
                  <th scope="row">
                    <Link to={courseUrl(c.code)}>{c.title || c.code}</Link>
                    <span className="code">{c.code}</span>
                  </th>
                  <td>
                    <Sparkline values={mainTerms.map((t) => c.terms[t.key]?.s ?? 0)} label={`${c.code} sections by term`} />
                  </td>
                  <td className="num">
                    {offered} of {mainTerms.length}
                  </td>
                  <td className="num">{n ? fmt(n) : <span className="muted">—</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
