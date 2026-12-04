import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import { useMeta, type Campus, type Meta, type Term } from "./data";

interface CampusState {
  campus: string;
  setCampus: (code: string) => void;
  meta: Meta | undefined;
  info: Campus | undefined;
  /** This campus's terms, oldest first. */
  terms: Term[];
  termByKey: Map<string, Term>;
}

const CampusContext = createContext<CampusState | null>(null);
const STORAGE_KEY = "stats-campus";

export function CampusProvider({ children }: { children: ReactNode }) {
  const meta = useMeta().data;
  const [campus, setCampusState] = useState(() => localStorage.getItem(STORAGE_KEY) ?? "NB");

  const value = useMemo<CampusState>(() => {
    const info = meta?.campuses.find((c) => c.code === campus);
    const termByKey = new Map((meta?.terms ?? []).map((t) => [t.key, t]));
    const terms = (info?.terms ?? []).map((k) => termByKey.get(k)).filter((t): t is Term => Boolean(t));
    return {
      campus,
      setCampus: (code) => {
        localStorage.setItem(STORAGE_KEY, code);
        setCampusState(code);
      },
      meta,
      info,
      terms,
      termByKey,
    };
  }, [campus, meta]);

  return <CampusContext.Provider value={value}>{children}</CampusContext.Provider>;
}

export function useCampus(): CampusState {
  const value = useContext(CampusContext);
  if (!value) throw new Error("useCampus needs a CampusProvider");
  return value;
}
