// Small hand-rolled SVG charts. No chart library, so they drop into any React app.
// Every chart has a hover/focus tooltip and a table view, so no value is hover-only.

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router";
import { fmt, tick } from "./format";

/* ------------------------------------------------------------- plumbing */

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

/** Round tick values: 0, 2,000, 4,000 … covering max. */
function niceTicks(max: number, count = 4): number[] {
  if (max <= 0) return [0];
  const raw = max / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? raw;
  const ticks = [];
  for (let v = 0; v <= max + step * 0.001; v += step) ticks.push(v);
  if (ticks[ticks.length - 1] < max) ticks.push(ticks[ticks.length - 1] + step);
  return ticks;
}

interface TipState {
  x: number;
  y: number;
  content: ReactNode;
}

function Tooltip({ tip, width }: { tip: TipState | null; width: number }) {
  if (!tip) return null;
  const flip = tip.x > width * 0.6;
  return (
    <div
      className="chart-tip"
      role="status"
      style={{ left: tip.x, top: tip.y, transform: `translate(${flip ? "calc(-100% - 12px)" : "12px"}, -50%)` }}
    >
      {tip.content}
    </div>
  );
}

export function TipRow({ slot, value, label, mark = "line" }: { slot?: number; value: ReactNode; label: ReactNode; mark?: "line" | "box" }) {
  return (
    <div className="tip-row">
      {slot !== undefined && <span className={`key key-${mark}`} style={{ background: `var(--series-${slot})` }} />}
      <strong>{value}</strong>
      <span>{label}</span>
    </div>
  );
}

export function Legend({ items, mark = "box" }: { items: { name: string; slot: number }[]; mark?: "box" | "line" }) {
  return (
    <ul className="legend">
      {items.map((item) => (
        <li key={item.name}>
          <span className={`key key-${mark}`} style={{ background: `var(--series-${item.slot})` }} />
          {item.name}
        </li>
      ))}
    </ul>
  );
}

/** A collapsed table with the chart's numbers, for screen readers and anyone who wants exact values. */
export function TableView({ head, rows }: { head: string[]; rows: ReactNode[][] }) {
  return (
    <details className="table-view">
      <summary>Show as table</summary>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              {head.map((h) => (
                <th key={h} scope="col">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => (
              <tr key={i}>
                {row.map((cell, j) => (j === 0 ? <th key={j} scope="row">{cell}</th> : <td key={j}>{cell}</td>))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

/** A column with a 4px rounded top and a square base. */
function columnPath(x: number, y: number, w: number, h: number): string {
  const r = Math.min(4, w / 2, h);
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
}

/* --------------------------------------------------------- column chart */

export interface Column {
  key: string;
  axis: string; // short x label
  label: string; // full name for the tooltip
  value: number;
  slot: number; // series color slot
  series: string;
}

export function ColumnChart({ columns, height = 220, unit = "sections", ariaLabel }: { columns: Column[]; height?: number; unit?: string; ariaLabel: string }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [tip, setTip] = useState<TipState | null>(null);
  const [hover, setHover] = useState<number | null>(null);
  const pad = { top: 22, right: 8, bottom: 26, left: 48 };
  const ticks = niceTicks(Math.max(...columns.map((c) => c.value), 1));
  const top = ticks[ticks.length - 1];
  const plotW = Math.max(0, width - pad.left - pad.right);
  const plotH = height - pad.top - pad.bottom;
  const band = columns.length ? plotW / columns.length : 0;
  const barW = Math.min(24, Math.max(2, band - 2));
  const y = (v: number) => pad.top + plotH - (v / top) * plotH;
  const every = Math.max(1, Math.ceil(36 / Math.max(band, 1)));
  const last = columns.length - 1;

  const show = (i: number) => {
    const c = columns[i];
    setHover(i);
    setTip({
      x: pad.left + band * i + band / 2,
      y: y(c.value),
      content: <TipRow slot={c.slot} mark="box" value={`${fmt(c.value)} ${unit}`} label={c.label} />,
    });
  };
  const hide = () => {
    setHover(null);
    setTip(null);
  };

  return (
    <div className="chart" ref={ref} style={{ height }}>
      {width > 0 && (
        <svg width={width} height={height} role="img" aria-label={ariaLabel}>
          {ticks.map((t) => (
            <g key={t}>
              <line className="grid" x1={pad.left} x2={width - pad.right} y1={y(t)} y2={y(t)} />
              <text className="axis" x={pad.left - 8} y={y(t)} dy="0.32em" textAnchor="end">
                {tick(t)}
              </text>
            </g>
          ))}
          {columns.map((c, i) => {
            const x = pad.left + band * i + (band - barW) / 2;
            const h = Math.max(0, pad.top + plotH - y(c.value));
            return (
              <g
                key={c.key}
                className="hit"
                tabIndex={0}
                aria-label={`${c.label}: ${fmt(c.value)} ${unit}`}
                onPointerEnter={() => show(i)}
                onPointerLeave={hide}
                onFocus={() => show(i)}
                onBlur={hide}
              >
                <rect x={pad.left + band * i} y={pad.top} width={band} height={plotH} fill="transparent" />
                {h > 0 && (
                  <path
                    d={columnPath(x, y(c.value), barW, h)}
                    style={{ fill: `var(--series-${c.slot})` }}
                    className={hover !== null && hover !== i ? "dim" : undefined}
                  />
                )}
                {(i % every === 0 || i === last) && (i === last || last - i >= every) && (
                  <text className="axis" x={pad.left + band * i + band / 2} y={height - 8} textAnchor="middle">
                    {c.axis}
                  </text>
                )}
              </g>
            );
          })}
          {last >= 0 && columns[last].value > 0 && (
            <text className="value-label" x={pad.left + band * last + band / 2} y={y(columns[last].value) - 6} textAnchor="middle">
              {tick(columns[last].value)}
            </text>
          )}
          <line className="baseline" x1={pad.left} x2={width - pad.right} y1={pad.top + plotH} y2={pad.top + plotH} />
        </svg>
      )}
      <Tooltip tip={tip} width={width} />
    </div>
  );
}

/* ----------------------------------------------------------- line chart */

export interface LineSeries {
  name: string;
  slot: number;
  values: (number | null)[];
}

export function LineChart({
  labels,
  axisLabels,
  series,
  format,
  max,
  height = 240,
  notes = [],
  ariaLabel,
}: {
  labels: string[];
  axisLabels: string[];
  series: LineSeries[];
  format: (v: number) => string;
  max?: number;
  height?: number;
  notes?: { index: number; text: string }[];
  ariaLabel: string;
}) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [active, setActive] = useState<number | null>(null);
  const pad = { top: 26, right: 96, bottom: 26, left: 48 };
  const dataMax = Math.max(...series.flatMap((s) => s.values.filter((v): v is number => v !== null)), 0);
  const ticks = niceTicks(max ?? dataMax);
  const top = ticks[ticks.length - 1];
  const plotW = Math.max(0, width - pad.left - pad.right);
  const plotH = height - pad.top - pad.bottom;
  const n = labels.length;
  const x = (i: number) => pad.left + (n <= 1 ? plotW / 2 : (i / (n - 1)) * plotW);
  const y = (v: number) => pad.top + plotH - (v / top) * plotH;
  const every = Math.max(1, Math.ceil(40 / Math.max(plotW / Math.max(n - 1, 1), 1)));

  const pick = (clientX: number, svg: SVGSVGElement) => {
    const left = svg.getBoundingClientRect().left;
    const i = Math.round(((clientX - left - pad.left) / plotW) * (n - 1));
    setActive(Math.min(n - 1, Math.max(0, i)));
  };

  // End labels: the series name and last value, nudged apart only if they would overlap.
  const ends = series
    .map((s) => ({ s, v: s.values[n - 1] }))
    .filter((e): e is { s: LineSeries; v: number } => e.v !== null)
    .map((e) => ({ ...e, ty: y(e.v) }))
    .sort((a, b) => a.ty - b.ty);
  for (let i = 1; i < ends.length; i++) ends[i].ty = Math.max(ends[i].ty, ends[i - 1].ty + 15);

  const tip: TipState | null =
    active === null
      ? null
      : {
          x: x(active),
          y: pad.top + plotH / 2,
          content: (
            <>
              <div className="tip-title">{labels[active]}</div>
              {series.map((s) => (
                <TipRow key={s.name} slot={s.slot} value={s.values[active] === null ? "—" : format(s.values[active]!)} label={s.name} />
              ))}
            </>
          ),
        };

  return (
    <div className="chart" ref={ref} style={{ height }}>
      {width > 0 && (
        <svg
          width={width}
          height={height}
          role="img"
          aria-label={ariaLabel}
          tabIndex={0}
          onPointerMove={(e) => pick(e.clientX, e.currentTarget)}
          onPointerLeave={() => setActive(null)}
          onFocus={() => setActive(n - 1)}
          onBlur={() => setActive(null)}
          onKeyDown={(e) => {
            if (e.key === "ArrowLeft") setActive((a) => Math.max(0, (a ?? n) - 1));
            if (e.key === "ArrowRight") setActive((a) => Math.min(n - 1, (a ?? -1) + 1));
          }}
        >
          {ticks.map((t) => (
            <g key={t}>
              <line className="grid" x1={pad.left} x2={pad.left + plotW} y1={y(t)} y2={y(t)} />
              <text className="axis" x={pad.left - 8} y={y(t)} dy="0.32em" textAnchor="end">
                {format(t)}
              </text>
            </g>
          ))}
          {axisLabels.map((label, i) =>
            i % every === 0 || i === n - 1 ? (
              (i === n - 1 || n - 1 - i >= every) && (
                <text key={i} className="axis" x={x(i)} y={height - 8} textAnchor="middle">
                  {label}
                </text>
              )
            ) : null,
          )}
          {notes.map((note) => (
            <g key={note.index}>
              <line className="note-line" x1={x(note.index)} x2={x(note.index)} y1={pad.top - 4} y2={pad.top + plotH} />
              <text className="note" x={x(note.index) + 4} y={pad.top - 10}>
                {note.text}
              </text>
            </g>
          ))}
          {active !== null && <line className="crosshair" x1={x(active)} x2={x(active)} y1={pad.top} y2={pad.top + plotH} />}
          {series.map((s) => {
            const d = s.values
              .map((v, i) => (v === null ? null : `${x(i)},${y(v)}`))
              .reduce<string[]>((acc, p, i, all) => {
                if (p) acc.push(`${i === 0 || all[i - 1] === null ? "M" : "L"}${p}`);
                return acc;
              }, [])
              .join("");
            return <path key={s.name} d={d} className="line" style={{ stroke: `var(--series-${s.slot})` }} />;
          })}
          {series.map((s) => {
            const i = active ?? n - 1;
            const v = s.values[i];
            return v === null ? null : <circle key={s.name} className="dot" cx={x(i)} cy={y(v)} r={4} style={{ fill: `var(--series-${s.slot})` }} />;
          })}
          {ends.map((e) => (
            <text key={e.s.name} className="end-label" x={pad.left + plotW + 10} y={e.ty} dy="0.32em">
              <tspan className="end-value">{format(e.v)}</tspan> {e.s.name}
            </text>
          ))}
          <line className="baseline" x1={pad.left} x2={pad.left + plotW} y1={pad.top + plotH} y2={pad.top + plotH} />
        </svg>
      )}
      <Tooltip tip={tip} width={width} />
    </div>
  );
}

/* -------------------------------------------------------------- heatmap */

const STEPS = 6;

export function Heatmap({
  rows,
  cols,
  values,
  unit,
  ariaLabel,
}: {
  rows: string[];
  cols: string[];
  values: number[][];
  unit: string;
  ariaLabel: string;
}) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [tip, setTip] = useState<TipState | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const max = Math.max(...values.flat(), 1);
  const pad = { top: 4, right: 4, bottom: 24, left: 92 };
  const cellW = Math.max(8, (width - pad.left - pad.right) / cols.length);
  const cellH = 30;
  const height = pad.top + rows.length * cellH + pad.bottom;
  const step = (v: number) => (v === 0 ? 0 : Math.min(STEPS, Math.ceil((v / max) * STEPS)));
  const every = Math.ceil(44 / cellW);

  return (
    <div className="chart" ref={ref} style={{ minHeight: height }}>
      {width > 0 && (
        <svg width={width} height={height} role="img" aria-label={ariaLabel}>
          {rows.map((row, r) => (
            <text key={row} className="axis" x={pad.left - 10} y={pad.top + r * cellH + cellH / 2} dy="0.32em" textAnchor="end">
              {row}
            </text>
          ))}
          {cols.map((col, c) =>
            c % every === 0 ? (
              <text key={col} className="axis" x={pad.left + c * cellW + 1} y={height - 8}>
                {col}
              </text>
            ) : null,
          )}
          {values.map((line, r) =>
            line.map((v, c) => {
              const id = `${r}-${c}`;
              const show = () => {
                setHover(id);
                setTip({
                  x: pad.left + c * cellW + cellW / 2,
                  y: pad.top + r * cellH + cellH / 2,
                  content: <TipRow value={`${fmt(v)} ${unit}`} label={`${rows[r]}, ${cols[c]}`} />,
                });
              };
              const hide = () => {
                setHover(null);
                setTip(null);
              };
              return (
                <rect
                  key={id}
                  className={`cell seq-${step(v)}${hover === id ? " lift" : ""}`}
                  x={pad.left + c * cellW + 1}
                  y={pad.top + r * cellH + 1}
                  width={cellW - 2}
                  height={cellH - 2}
                  rx={3}
                  tabIndex={0}
                  aria-label={`${rows[r]} ${cols[c]}: ${fmt(v)} ${unit}`}
                  onPointerEnter={show}
                  onPointerLeave={hide}
                  onFocus={show}
                  onBlur={hide}
                />
              );
            }),
          )}
        </svg>
      )}
      <Tooltip tip={tip} width={width} />
      <div className="seq-legend" aria-hidden="true">
        <span>Fewer</span>
        {Array.from({ length: STEPS + 1 }, (_, i) => (
          <span key={i} className={`swatch seq-${i}`} />
        ))}
        <span>More</span>
      </div>
    </div>
  );
}

/* ------------------------------------------------------ diverging bars */

export interface ChangeRow {
  key: string;
  label: string;
  sub: string;
  value: number;
  href: string;
}

export function ChangeBars({ rows, format }: { rows: ChangeRow[]; format: (v: number) => string }) {
  const max = Math.max(...rows.map((r) => Math.abs(r.value)), 1);
  return (
    <ul className="change-bars">
      {rows.map((row) => {
        const share = (Math.abs(row.value) / max) * 50;
        const up = row.value >= 0;
        return (
          <li key={row.key}>
            <Link to={row.href} className="change-row" title={`${row.label}: ${format(row.value)}`}>
              <span className="change-name">
                <span>{row.label}</span>
                <span className="muted">{row.sub}</span>
              </span>
              <span className="change-track">
                <span className="change-zero" />
                <span
                  className={`change-bar ${up ? "up" : "down"}`}
                  style={up ? { left: "50%", width: `${share}%` } : { right: "50%", width: `${share}%` }}
                />
                <span className="change-value" style={up ? { left: `calc(50% + ${share}% + 6px)` } : { right: `calc(50% + ${share}% + 6px)` }}>
                  {format(row.value)}
                </span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/* ------------------------------------------------------------ sparkline */

export function Sparkline({ values, label }: { values: (number | null)[]; label: string }) {
  const w = 96;
  const h = 26;
  const nums = values.filter((v): v is number => v !== null);
  const max = Math.max(...nums, 1);
  const x = (i: number) => 2 + (i / Math.max(values.length - 1, 1)) * (w - 4);
  const y = (v: number) => h - 3 - (v / max) * (h - 6);
  const d = values
    .map((v, i) => (v === null ? null : `${x(i)},${y(v)}`))
    .reduce<string[]>((acc, p, i, all) => {
      if (p) acc.push(`${i === 0 || all[i - 1] === null ? "M" : "L"}${p}`);
      return acc;
    }, [])
    .join("");
  const lastIndex = values.length - 1;
  const last = values[lastIndex];
  return (
    <svg className="spark" width={w} height={h} role="img" aria-label={label}>
      <path d={d} />
      {last !== null && <circle cx={x(lastIndex)} cy={y(last)} r={3} />}
    </svg>
  );
}
