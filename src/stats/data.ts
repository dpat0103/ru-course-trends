// Types and loaders for the pre-built stats files in public/data/.
// Everything is static JSON, so this works on any static host.

import { useQuery } from "@tanstack/react-query";

/** Where the data files are served from. Change this when embedding elsewhere. */
export const DATA_BASE = "/data";

export const DELIVERY = ["inPerson", "online", "hybrid", "noRoom", "arranged"] as const;
export type Delivery = (typeof DELIVERY)[number];

export interface Term {
  key: string; // "2026-9"
  year: number;
  term: number; // 0 winter, 1 spring, 7 summer, 9 fall
  season: "Winter" | "Spring" | "Summer" | "Fall";
  label: string; // "Fall 2026"
  fetchedAt: string;
}

export interface Campus {
  code: string;
  name: string;
  terms: string[];
}

export interface Meta {
  generatedAt: string;
  source: string;
  campuses: Campus[];
  terms: Term[];
}

export interface TermStats {
  key: string;
  courses: number;
  sections: number;
  subjects: number;
  instructors: number;
  unassigned: number;
  undergrad: number;
  graduate: number;
  delivery: Record<Delivery, number>;
}

export interface Overview {
  terms: TermStats[];
  heat: { days: string[]; firstHour: number; lastHour: number; grid: Record<string, number[][]> };
}

export interface SubjectRow {
  code: string;
  name: string;
  sections: Record<string, number>;
  courses: Record<string, number>;
}

export interface CourseTerm {
  s: number; // sections
  i: [string, number][]; // instructor name, sections taught
  d: number[]; // sections by delivery, in DELIVERY order
}

export interface Course {
  code: string; // "01:198:111"
  title: string;
  level: string | null;
  credits: number | null;
  core: string[];
  terms: Record<string, CourseTerm>;
}

export interface SubjectDetail {
  code: string;
  name: string;
  courses: Course[];
}

/** termKey, course code, title, sections taught */
export type TaughtRow = [string, string, string, number];

export interface SearchIndex {
  courses: [string, string][];
  subjects: [string, string][];
  instructors: string[];
}

async function getJson<T>(path: string): Promise<T> {
  const response = await fetch(`${DATA_BASE}/${path}`);
  if (!response.ok) throw new Error(`${path}: ${response.status}`);
  return (await response.json()) as T;
}

const forever = { staleTime: Infinity, gcTime: Infinity, retry: 1 } as const;

export const useMeta = () => useQuery({ queryKey: ["meta"], queryFn: () => getJson<Meta>("meta.json"), ...forever });

export const useOverview = (campus: string) =>
  useQuery({
    queryKey: ["overview", campus],
    queryFn: () => getJson<Overview>(`${campus}/overview.json`),
    placeholderData: (previous) => previous, // keep the old charts while switching campus
    ...forever,
  });

export const useSubjects = (campus: string) =>
  useQuery({
    queryKey: ["subjects", campus],
    queryFn: () => getJson<{ subjects: SubjectRow[] }>(`${campus}/subjects.json`),
    placeholderData: (previous) => previous,
    ...forever,
  });

export const useSubject = (campus: string, code: string | undefined) =>
  useQuery({
    queryKey: ["subject", campus, code],
    queryFn: () => getJson<SubjectDetail>(`${campus}/subject/${code}.json`),
    enabled: Boolean(code),
    ...forever,
  });

export function instructorShard(name: string): string {
  const first = name.charAt(0).toUpperCase();
  return first >= "A" && first <= "Z" ? first : "_";
}

export const useInstructor = (campus: string, name: string | undefined) =>
  useQuery({
    queryKey: ["instructors", campus, name ? instructorShard(name) : ""],
    queryFn: () => getJson<Record<string, TaughtRow[]>>(`${campus}/instructors/${instructorShard(name!)}.json`),
    enabled: Boolean(name),
    select: (shard) => shard[name!] ?? null,
    ...forever,
  });

export const useSearchIndex = (campus: string, enabled: boolean) =>
  useQuery({
    queryKey: ["search", campus],
    queryFn: () => getJson<SearchIndex>(`${campus}/search.json`),
    enabled,
    ...forever,
  });
