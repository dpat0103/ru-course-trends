import type { Delivery, Term, TermStats } from "./data";

const whole = new Intl.NumberFormat("en-US");

export const fmt = (n: number) => whole.format(Math.round(n));
export const pct = (n: number, digits = 1) => `${(n * 100).toFixed(digits)}%`;

/** Compact axis tick: 950, 1,000, 12K. */
export function tick(n: number): string {
  if (Math.abs(n) >= 10_000) return `${Math.round(n / 1000)}K`;
  return whole.format(n);
}

/** "Fall 2026" → "F26", for tight axes. */
// Two letters keep Spring and Summer apart: "Fa26", "Sp27", "Su26", "Wi27".
export const shortTerm = (t: Term) => `${t.season.slice(0, 2)}${String(t.year).slice(2)}`;

export const isMainTerm = (t: Term) => t.term === 1 || t.term === 9;

export const DELIVERY_LABEL: Record<Delivery, string> = {
  inPerson: "In person",
  online: "Online",
  hybrid: "Hybrid",
  noRoom: "Time set, no room listed",
  arranged: "By arrangement",
};

/** Sections with a set schedule: everything but research, independent study and similar. */
export function scheduled(t: TermStats): number {
  const d = t.delivery;
  return d.inPerson + d.online + d.hybrid + d.noRoom;
}

export function hourLabel(hour: number): string {
  const h = hour % 12 === 0 ? 12 : hour % 12;
  return `${h} ${hour < 12 ? "AM" : "PM"}`;
}

export const DAY_NAMES: Record<string, string> = {
  M: "Monday",
  T: "Tuesday",
  W: "Wednesday",
  H: "Thursday",
  F: "Friday",
};

/** "SELIM, SAMAH" → "Samah Selim". */
export function personName(raw: string): string {
  const [last, first] = raw.split(",").map((s) => s.trim());
  const title = (s: string) => s.toLowerCase().replace(/(^|[\s'-])(\p{L})/gu, (_, sep, c) => sep + c.toUpperCase());
  return first ? `${title(first)} ${title(last)}` : title(last);
}

/** Change between two counts, as a signed string: "+12" or "−4". */
export function signed(n: number): string {
  if (n === 0) return "0";
  return `${n > 0 ? "+" : "−"}${fmt(Math.abs(n))}`;
}

/** Path prefix the pages live under: "" at the site root, or e.g. "/trends" if mounted inside another app. */
export const STATS_BASE = "";

export const statsPath = (path: string) => `${STATS_BASE}${path}`;
export const courseUrl = (code: string) => statsPath(`/courses/${code}`);
export const subjectUrl = (code: string) => statsPath(`/subjects/${code}`);
export const instructorUrl = (name: string) => statsPath(`/instructors/${encodeURIComponent(name)}`);
