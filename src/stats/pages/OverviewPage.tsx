import { useMemo } from "react";
import { useSearchParams } from "react-router";
import { useCampus } from "../campus";
import { ChangeBars, ColumnChart, Heatmap, Legend, LineChart, TableView, type ChangeRow } from "../charts";
import { useOverview, useSubjects, type TermStats } from "../data";
import { DAY_NAMES, fmt, hourLabel, isMainTerm, pct, scheduled, shortTerm, signed, subjectUrl } from "../format";
import { Failed, Loading, Panel, SEASON_SLOT, Tiles, useCurrentTerm, useMainTerms, type TileProps } from "../ui";

export function OverviewPage() {
  const { campus, info, terms, termByKey } = useCampus();
  const mainTerms = useMainTerms();
  const overview = useOverview(campus);
  const subjects = useSubjects(campus);
  const [params, setParams] = useSearchParams();

  const current = useCurrentTerm();
  const selectedKey = params.get("term") && termByKey.has(params.get("term")!) ? params.get("term")! : current?.key;
  const selected = selectedKey ? termByKey.get(selectedKey) : undefined;
  const statsByKey = useMemo(() => new Map((overview.data?.terms ?? []).map((t) => [t.key, t])), [overview.data]);
  const stats = selectedKey ? statsByKey.get(selectedKey) : undefined;

  // Same season a year earlier, and the earliest same-season term, for comparisons.
  const sameSeason = selected ? terms.filter((t) => t.term === selected.term && t.year < selected.year) : [];
  const yearAgo = sameSeason.find((t) => t.year === (selected?.year ?? 0) - 1);
  const earliest = sameSeason[0];

  const changeRows: ChangeRow[] = useMemo(() => {
    if (!subjects.data || !selectedKey || !earliest) return [];
    const rows = subjects.data.subjects
      .map((s) => {
        const now = s.sections[selectedKey] ?? 0;
        const then = s.sections[earliest.key] ?? 0;
        return { s, now, then, diff: now - then };
      })
      .filter((r) => Math.max(r.now, r.then) >= 10);
    const sorted = [...rows].sort((a, b) => b.diff - a.diff);
    const pick = [...sorted.slice(0, 6), ...sorted.slice(-6).reverse()].filter((r, i, all) => all.indexOf(r) === i && r.diff !== 0);
    return pick
      .sort((a, b) => b.diff - a.diff)
      .map((r) => ({
        key: r.s.code,
        label: r.s.name,
        sub: `${r.s.code} · ${fmt(r.then)} → ${fmt(r.now)} sections`,
        value: r.diff,
        href: subjectUrl(r.s.code),
      }));
  }, [subjects.data, selectedKey, earliest]);

  if (overview.isError) return <Failed what="the overview" />;
  if (!overview.data || !selected || !stats) return <Loading what="the overview" />;

  const before = yearAgo ? statsByKey.get(yearAgo.key) : undefined;
  const onlineShare = (t: TermStats) => (scheduled(t) ? (t.delivery.online + t.delivery.hybrid) / scheduled(t) : 0);
  const delta = (now: number, then: number | undefined, asPct = false): TileProps["delta"] => {
    if (then === undefined || !yearAgo) return undefined;
    const diff = now - then;
    const text = asPct ? `${diff >= 0 ? "+" : "−"}${(Math.abs(diff) * 100).toFixed(1)} pts vs ${yearAgo.label}` : `${signed(diff)} vs ${yearAgo.label}`;
    return { text, tone: diff > 0 ? "up" : diff < 0 ? "down" : "flat" };
  };

  const mainStats = mainTerms.map((t) => ({ t, s: statsByKey.get(t.key)! })).filter((r) => r.s);
  const heat = overview.data.heat;
  const grid = heat.grid[selected.key];
  const hours = Array.from({ length: heat.lastHour - heat.firstHour + 1 }, (_, i) => hourLabel(heat.firstHour + i));
  const unassignedShare = stats.unassigned / Math.max(stats.sections, 1);
  const remoteIndex = mainStats.findIndex((r) => r.t.key === "2021-1");

  return (
    <>
      <section className="page-head">
        <h1>
          {info?.name ?? campus} courses, {terms[0]?.label} to {terms[terms.length - 1]?.label}
        </h1>
        <p className="lead">
          Every course and section Rutgers has listed in the Schedule of Classes since {terms[0]?.label}: what's offered, how it's taught, when it
          meets, and who teaches it.
        </p>
      </section>

      <div className="filters">
        <label>
          <span>Term</span>
          <select value={selected.key} onChange={(e) => setParams({ term: e.target.value })}>
            {[...terms].reverse().map((t) => (
              <option key={t.key} value={t.key}>
                {t.label}
              </option>
            ))}
          </select>
        </label>
        {!isMainTerm(selected) && <span className="muted">Summer and winter terms are much smaller than fall and spring.</span>}
      </div>

      <Tiles
        tiles={[
          { label: "Courses", value: fmt(stats.courses), delta: delta(stats.courses, before?.courses), tone: "accent" },
          { label: "Sections", value: fmt(stats.sections), delta: delta(stats.sections, before?.sections) },
          { label: "Instructors listed", value: fmt(stats.instructors), delta: delta(stats.instructors, before?.instructors) },
          {
            label: "Online or hybrid",
            value: pct(onlineShare(stats)),
            delta: delta(onlineShare(stats), before ? onlineShare(before) : undefined, true),
            note: "of sections with a set schedule",
          },
          { label: "Subjects", value: fmt(stats.subjects), delta: delta(stats.subjects, before?.subjects) },
          {
            label: "No instructor listed",
            value: pct(unassignedShare),
            tone: unassignedShare > 0.15 ? "warn" : undefined,
            note: unassignedShare > 0.15 ? "Instructors are still being assigned for this term" : "of sections",
          },
        ]}
      />

      <Panel title="Sections offered each term" caption="Fall and spring terms. Summer and winter are left out so the bars compare like with like.">
        <Legend items={[{ name: "Fall", slot: 1 }, { name: "Spring", slot: 2 }]} />
        <ColumnChart
          ariaLabel="Sections offered each fall and spring term"
          columns={mainStats.map(({ t, s }) => ({ key: t.key, axis: shortTerm(t), label: t.label, value: s.sections, slot: SEASON_SLOT[t.season], series: t.season }))}
        />
        <TableView
          head={["Term", "Courses", "Sections", "Instructors", "Undergrad sections", "Graduate sections"]}
          rows={mainStats.map(({ t, s }) => [t.label, fmt(s.courses), fmt(s.sections), fmt(s.instructors), fmt(s.undergrad), fmt(s.graduate)])}
        />
      </Panel>

      <Panel
        title="How classes are taught"
        caption="Share of sections with a set schedule. Research, independent study and other by-arrangement sections are left out."
      >
        <Legend
          mark="line"
          items={[
            { name: "In person", slot: 1 },
            { name: "Online", slot: 2 },
            { name: "Hybrid", slot: 3 },
          ]}
        />
        <LineChart
          ariaLabel="Share of scheduled sections taught in person, online and hybrid, by term"
          labels={mainStats.map(({ t }) => t.label)}
          axisLabels={mainStats.map(({ t }) => shortTerm(t))}
          max={1}
          format={(v) => pct(v, 0)}
          notes={remoteIndex >= 0 ? [{ index: remoteIndex, text: "Remote semester" }] : []}
          series={[
            { name: "In person", slot: 1, values: mainStats.map(({ s }) => s.delivery.inPerson / Math.max(scheduled(s), 1)) },
            { name: "Online", slot: 2, values: mainStats.map(({ s }) => s.delivery.online / Math.max(scheduled(s), 1)) },
            { name: "Hybrid", slot: 3, values: mainStats.map(({ s }) => s.delivery.hybrid / Math.max(scheduled(s), 1)) },
          ]}
        />
        <TableView
          head={["Term", "In person", "Online", "Hybrid", "Time set, no room", "By arrangement"]}
          rows={mainStats.map(({ t, s }) => [
            t.label,
            fmt(s.delivery.inPerson),
            fmt(s.delivery.online),
            fmt(s.delivery.hybrid),
            fmt(s.delivery.noRoom),
            fmt(s.delivery.arranged),
          ])}
        />
      </Panel>

      <Panel title={`When classes meet, ${selected.label}`} caption="Class meetings by weekday and start hour. A class that meets Monday and Wednesday counts once on each day.">
        {grid ? (
          <>
            <Heatmap
              ariaLabel={`Class meetings by weekday and start hour, ${selected.label}`}
              rows={heat.days.map((d) => DAY_NAMES[d])}
              cols={hours}
              values={grid}
              unit="class meetings"
            />
            <TableView head={["Day", ...hours]} rows={grid.map((row, i) => [DAY_NAMES[heat.days[i]], ...row.map(fmt)])} />
          </>
        ) : (
          <p className="muted">No meeting times for this term.</p>
        )}
      </Panel>

      {earliest && (
        <Panel
          title="Subjects that grew and shrank the most"
          caption={`Change in sections from ${earliest.label} to ${selected.label}. Subjects with fewer than 10 sections in both terms are left out. Some changes come from Rutgers renumbering or splitting a subject.`}
        >
          {changeRows.length ? <ChangeBars rows={changeRows} format={signed} /> : <Loading what="subjects" />}
        </Panel>
      )}
    </>
  );
}
