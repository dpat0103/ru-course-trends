import { Link, useParams } from "react-router";
import { useCampus } from "../campus";
import { ColumnChart, Legend, TableView } from "../charts";
import { DELIVERY, useSubject } from "../data";
import { DELIVERY_LABEL, fmt, instructorUrl, personName, shortTerm, subjectUrl , statsPath } from "../format";
import { Failed, Loading, Panel, SEASON_SLOT, Tiles } from "../ui";

export function CoursePage() {
  const { code = "" } = useParams();
  const { campus, info, terms } = useCampus();
  const subjectCode = code.split(":")[1];
  const subject = useSubject(campus, subjectCode);

  if (subject.isError) return <Failed what={`${code} at ${info?.name ?? campus}`} />;
  if (!subject.data) return <Loading what={code} />;
  const course = subject.data.courses.find((c) => c.code === code);
  if (!course) {
    return (
      <section className="page-head">
        <h1>{code}</h1>
        <p className="lead">This course isn't listed at {info?.name ?? campus} in any archived term.</p>
      </section>
    );
  }

  const offered = terms.filter((t) => course.terms[t.key]);
  const lastOffered = offered[offered.length - 1];
  const seasons = [...new Set(offered.map((t) => t.season))].sort((a, b) => SEASON_SLOT[a] - SEASON_SLOT[b]);

  // Instructor history: who taught it in which term, most recent teachers first.
  const people = new Map<string, Map<string, number>>();
  for (const t of offered) {
    for (const [name, sections] of course.terms[t.key].i) {
      if (!people.has(name)) people.set(name, new Map());
      people.get(name)!.set(t.key, sections);
    }
  }
  const lastTaught = (name: string) => Math.max(...[...people.get(name)!.keys()].map((k) => offered.findIndex((t) => t.key === k)));
  const newestFirst = [...offered].reverse();
  const instructors = [...people.keys()].sort((a, b) => lastTaught(b) - lastTaught(a) || people.get(b)!.size - people.get(a)!.size);

  return (
    <>
      <section className="page-head">
        <p className="crumbs">
          <Link to={statsPath("/subjects")}>Subjects</Link> / <Link to={subjectUrl(subject.data.code)}>{subject.data.name}</Link> / {course.code}
        </p>
        <h1>{course.title || course.code}</h1>
        <p className="chips">
          <span className="chip">{course.code}</span>
          {course.credits !== null && <span className="chip">{course.credits} credits</span>}
          {course.level && <span className="chip">{course.level === "G" ? "Graduate" : "Undergraduate"}</span>}
          {course.core.map((c) => (
            <span key={c} className="chip chip-soft" title="Core curriculum code">
              {c}
            </span>
          ))}
        </p>
      </section>

      <Tiles
        tiles={[
          { label: "Terms offered", value: `${offered.length} of ${terms.length}`, tone: "accent", note: `since ${terms[0]?.label}` },
          { label: `Sections, ${lastOffered?.label ?? "—"}`, value: fmt(lastOffered ? course.terms[lastOffered.key].s : 0), note: "most recent term offered" },
          { label: "Instructors listed", value: fmt(instructors.length), note: "across all terms" },
        ]}
      />

      <Panel title="Sections each term" caption="Every archived term, including summer and winter. A gap means the course wasn't offered.">
        <Legend items={seasons.map((s) => ({ name: s, slot: SEASON_SLOT[s] }))} />
        <ColumnChart
          ariaLabel={`${course.code} sections each term`}
          columns={terms.map((t) => ({
            key: t.key,
            axis: shortTerm(t),
            label: t.label,
            value: course.terms[t.key]?.s ?? 0,
            slot: SEASON_SLOT[t.season],
            series: t.season,
          }))}
        />
        <TableView
          head={["Term", "Sections", ...DELIVERY.map((d) => DELIVERY_LABEL[d])]}
          rows={offered.map((t) => [t.label, fmt(course.terms[t.key].s), ...course.terms[t.key].d.map(fmt)])}
        />
      </Panel>

      <Panel title="Who taught it" caption="Sections per instructor in each term the course was offered, newest first. Instructor names are as Rutgers lists them, so two people with the same name share a row.">
        {instructors.length ? (
          <div className="table-scroll">
            <table className="data-table matrix">
              <thead>
                <tr>
                  <th scope="col">Instructor</th>
                  {newestFirst.map((t) => (
                    <th key={t.key} scope="col" title={t.label}>
                      {shortTerm(t)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {instructors.map((name) => (
                  <tr key={name}>
                    <th scope="row">
                      <Link to={instructorUrl(name)}>{personName(name)}</Link>
                    </th>
                    {newestFirst.map((t) => {
                      const n = people.get(name)!.get(t.key);
                      return (
                        <td key={t.key} className="cellmark" title={n ? `${personName(name)}, ${t.label}: ${n} section${n === 1 ? "" : "s"}` : undefined}>
                          {n ? <span className="pip">{n}</span> : null}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="muted">No instructors have been listed for this course.</p>
        )}
      </Panel>
    </>
  );
}
