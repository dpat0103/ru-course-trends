import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { BrowserRouter, Link, NavLink, Outlet, Route, Routes, useLocation } from "react-router";
import { ARCHIVE_REPO, SITE_REPO, SITE_NAME } from "./stats/config";
import { CampusProvider, useCampus } from "./stats/campus";
import { statsRoutes } from "./stats/routes";
import { Search } from "./stats/Search";

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

function Layout() {
  const { meta, campus, setCampus } = useCampus();
  const updated = meta ? new Date(meta.generatedAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : null;
  return (
    <div className="app">
      <ScrollToTop />
      <header className="header">
        <div className="header-inner">
          <Link to="/" className="brand">
            <img src="/logo.svg" alt="" width={32} height={32} />
            <span>{SITE_NAME}</span>
          </Link>
          <nav className="nav" aria-label="Main">
            <NavLink to="/" end>
              Overview
            </NavLink>
            <NavLink to="/subjects">Subjects</NavLink>
            <NavLink to="/about">About</NavLink>
          </nav>
          <div className="header-end">
            <Search />
            {meta && (
              <label className="term-select">
                <span className="visually-hidden">Campus</span>
                <select value={campus} onChange={(e) => setCampus(e.target.value)}>
                  {meta.campuses.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
        </div>
      </header>
      <main className="main">
        <Outlet />
      </main>
      <footer className="footer">
        <span>
          Unofficial. Built from the public <a href="https://classes.rutgers.edu/soc/">Rutgers Schedule of Classes</a>
          {updated && `, last updated ${updated}`}. Not affiliated with or endorsed by Rutgers University.
        </span>
        <span className="footer-links">
          <Link to="/about">About the data</Link>
          <a href={ARCHIVE_REPO}>Data archive</a>
          <a href={SITE_REPO}>Source code</a>
        </span>
      </footer>
    </div>
  );
}

function NotFound() {
  return (
    <section className="page-head">
      <h1>Page not found</h1>
      <p className="lead">
        <Link to="/">Go to the overview</Link>
      </p>
    </section>
  );
}

const TITLES: [RegExp, string][] = [
  [/^\/subjects$/, "Subjects"],
  [/^\/subjects\//, "Subject"],
  [/^\/courses\//, "Course"],
  [/^\/instructors\//, "Instructor"],
  [/^\/about$/, "About the data"],
];

function DocumentTitle() {
  const { pathname } = useLocation();
  useEffect(() => {
    const page = TITLES.find(([pattern]) => pattern.test(pathname))?.[1];
    document.title = page ? `${page} · ${SITE_NAME}` : SITE_NAME;
  }, [pathname]);
  return null;
}

export function App() {
  const [client] = useState(() => new QueryClient());
  return (
    <QueryClientProvider client={client}>
      <BrowserRouter>
        <CampusProvider>
          <DocumentTitle />
          <Routes>
            <Route element={<Layout />}>
              {statsRoutes}
              <Route path="*" element={<NotFound />} />
            </Route>
          </Routes>
        </CampusProvider>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
