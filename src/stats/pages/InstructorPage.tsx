import { Link, useParams } from "react-router";
import { useCampus } from "../campus";
import { ColumnChart, Legend } from "../charts";
import { useInstructor } from "../data";
import { courseUrl, fmt, personName, shortTerm } from "../format";
import { Failed, Loading, Panel, SEASON_SLOT, Tiles } from "../ui";

export function InstructorPage() {
  const { name: raw = "" } = useParams();
  const name = decodeURIComponent(raw);
  const { campus, info, terms, termByKey } = useCampus();
  const taught = useInstructor(campus, name);

  if (taught.isError) return <Failed what={`${personName(name)}'s courses`} />;
  if (taught.isPending) return <Loading what={personName(name)} />;
  if (!taught.data) {
    return (
      <section className="page-head">
        <h1>{personName(name)}</h1>
        <p className="lead">No sections at {info?.name ?? campus} list this instructor.</p>
      </section>
    );
  }

  const rows = taught.data;
  const byTerm = new Map<string, typeof rows>();
  for (const row of rows) byTerm.set(row[0], [...(byTerm.get(row[0]) ?? []), row]);
  const activeTerms = terms.filter((t) => byTerm.has(t.key));
  const courses = new Set(rows.map((r) => r[1]));
  const sections = rows.reduce((n, r) => n + r[3], 0);
  const seasons = [...new Set(activeTerms.map((t) => t.season))].sort((a, b) => SEASON_SLOT[a] - SEASON_SLOT[b]);

  return (
    <>
      <section className="page-head">
        <p className="crumbs">Instructors / {name}</p>
        <h1>{personName(name)}</h1>
        <p className="lead">
          Listed on sections at {info?.name ?? campus} from {activeTerms[0]?.label} to {activeTerms[activeTerms.length - 1]?.label}. Rutgers lists names
          as last name and first name or initial, so people who share a name are combined here.
        </p>
      </section>

      <Tiles
        tiles={[
          { label: "Terms teaching", value: `${activeTerms.length} of ${terms.length}`, tone: "accent" },
          { label: "Different courses", value: fmt(courses.size) },
          { label: "Sections", value: fmt(sections), note: "all terms, including recitations and labs" },
        ]}
      />

      <Panel title="Sections each term">
        <Legend items={seasons.map((s) => ({ name: s, slot: SEASON_SLOT[s] }))} />
        <ColumnChart
          ariaLabel={`${personName(name)}: sections each term`}
          columns={terms.map((t) => ({
            key: t.key,
            axis: shortTerm(t),
            label: t.label,
            value: (byTerm.get(t.key) ?? []).reduce((n, r) => n + r[3], 0),
            slot: SEASON_SLOT[t.season],
            series: t.season,
          }))}
        />
      </Panel>

      <Panel title="Courses by term">
        <ol className="term-list">
          {[...activeTerms].reverse().map((t) => (
            <li key={t.key}>
              <h3>{termByKey.get(t.key)?.label}</h3>
              <ul>
                {byTerm.get(t.key)!.map(([, code, title, n]) => (
                  <li key={code}>
                    <Link to={courseUrl(code)}>{title || code}</Link> <span className="code">{code}</span>
                    <span className="muted">
                      {" "}
                      · {n} section{n === 1 ? "" : "s"}
                    </span>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      </Panel>
    </>
  );
}
