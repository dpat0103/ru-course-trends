import type { ReactNode } from "react";
import { useCampus } from "./campus";
import type { Term } from "./data";
import { isMainTerm } from "./format";

export function Panel({ title, caption, children, note }: { title: string; caption?: ReactNode; note?: ReactNode; children: ReactNode }) {
  return (
    <section className="panel">
      <header className="panel-head">
        <h2>{title}</h2>
        {caption && <p className="caption">{caption}</p>}
        {note && <p className="panel-note">{note}</p>}
      </header>
      <div className="panel-body">{children}</div>
    </section>
  );
}

export interface TileProps {
  label: string;
  value: string;
  delta?: { text: string; tone: "up" | "down" | "flat" };
  note?: string;
  tone?: "accent" | "warn";
}

export function Tiles({ tiles }: { tiles: TileProps[] }) {
  return (
    <dl className="tiles">
      {tiles.map((t) => (
        <div key={t.label} className="tile" data-tone={t.tone}>
          <dt>{t.label}</dt>
          <dd>{t.value}</dd>
          {t.delta && (
            <dd className="tile-note" data-delta={t.delta.tone}>
              {t.delta.text}
            </dd>
          )}
          {t.note && <dd className="tile-note">{t.note}</dd>}
        </div>
      ))}
    </dl>
  );
}

export function Loading({ what }: { what: string }) {
  return <p className="muted state">Loading {what}…</p>;
}

export function Failed({ what }: { what: string }) {
  return <p className="state error">Couldn't load {what}. Run the data build, then reload.</p>;
}

/** Fall and spring terms for the current campus, oldest first. */
export function useMainTerms(): Term[] {
  return useCampus().terms.filter(isMainTerm);
}

export const SEASON_SLOT: Record<Term["season"], number> = { Fall: 1, Spring: 2, Summer: 3, Winter: 4 };

/**
 * The current term: the latest fall or spring that has started. Upcoming terms are
 * listed months early, before most instructors and some courses are added, so
 * they make a misleading default.
 */
export function useCurrentTerm(): Term | undefined {
  const mainTerms = useMainTerms();
  const today = new Date();
  const started = mainTerms.filter((t) => new Date(t.year, t.term === 1 ? 0 : 8, 15) <= today);
  return started[started.length - 1] ?? mainTerms[mainTerms.length - 1];
}
