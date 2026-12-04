import { useMemo, useState } from "react";
import { Link } from "react-router";
import { useCampus } from "../campus";
import { Sparkline } from "../charts";
import { useSubjects } from "../data";
import { fmt, signed, subjectUrl } from "../format";
import { Failed, Loading, useCurrentTerm, useMainTerms } from "../ui";

type Sort = "name" | "sections" | "change";

export function SubjectsPage() {
  const { campus, info } = useCampus();
  const mainTerms = useMainTerms();
  const subjects = useSubjects(campus);
  const [filter, setFilter] = useState("");
  const [sort, setSort] = useState<Sort>("sections");

  const latest = useCurrentTerm();
  const first = latest ? mainTerms.find((t) => t.term === latest.term) : undefined;

  const rows = useMemo(() => {
    if (!subjects.data || !latest || !first) return [];
    const q = filter.trim().toLowerCase();
    return subjects.data.subjects
      .filter((s) => !q || s.name.toLowerCase().includes(q) || s.code.includes(q))
      .map((s) => ({
        s,
        now: s.sections[latest.key] ?? 0,
        change: (s.sections[latest.key] ?? 0) - (s.sections[first.key] ?? 0),
      }))
      .sort((a, b) =>
        sort === "name" ? a.s.name.localeCompare(b.s.name) : sort === "sections" ? b.now - a.now : b.change - a.change,
      );
  }, [subjects.data, filter, sort, latest, first]);

  if (subjects.isError) return <Failed what="subjects" />;
  if (!subjects.data || !latest || !first) return <Loading what="subjects" />;

  const header = (key: Sort, label: string) => (
    <th scope="col" aria-sort={sort === key ? (key === "name" ? "ascending" : "descending") : undefined}>
      <button type="button" className="sort" onClick={() => setSort(key)}>
        {label}
        {sort === key ? (key === "name" ? " ↑" : " ↓") : ""}
      </button>
    </th>
  );

  return (
    <>
      <section className="page-head">
        <h1>Subjects at {info?.name ?? campus}</h1>
        <p className="lead">
          {fmt(subjects.data.subjects.length)} subjects have appeared in the Schedule of Classes since {mainTerms[0]?.label}. Pick one to see its
          courses term by term.
        </p>
      </section>

      <div className="filters">
        <label className="grow">
          <span>Filter</span>
          <input type="search" value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Subject name or code, e.g. computer or 198" />
        </label>
        <span className="muted">{fmt(rows.length)} shown</span>
      </div>

      <div className="panel">
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                {header("name", "Subject")}
                <th scope="col">Fall and spring sections</th>
                {header("sections", `${latest.label}`)}
                {header("change", `Since ${first.label}`)}
              </tr>
            </thead>
            <tbody>
              {rows.map(({ s, now, change }) => (
                <tr key={s.code}>
                  <th scope="row">
                    <Link to={subjectUrl(s.code)}>{s.name}</Link>
                    <span className="code">{s.code}</span>
                  </th>
                  <td>
                    <Sparkline values={mainTerms.map((t) => s.sections[t.key] ?? null)} label={`${s.name} sections by term`} />
                  </td>
                  <td className="num">{fmt(now)}</td>
                  <td className="num" data-delta={change > 0 ? "up" : change < 0 ? "down" : "flat"}>
                    {signed(change)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
