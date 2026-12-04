// The pages as react-router routes. To mount them inside another app at a
// sub-path, render these under <Route path="trends"> and set STATS_BASE in
// format.ts to "/trends".

import { Route } from "react-router";
import { AboutPage } from "./pages/AboutPage";
import { CoursePage } from "./pages/CoursePage";
import { InstructorPage } from "./pages/InstructorPage";
import { OverviewPage } from "./pages/OverviewPage";
import { SubjectPage } from "./pages/SubjectPage";
import { SubjectsPage } from "./pages/SubjectsPage";

export const statsRoutes = (
  <>
    <Route index element={<OverviewPage />} />
    <Route path="subjects" element={<SubjectsPage />} />
    <Route path="subjects/:code" element={<SubjectPage />} />
    <Route path="courses/:code" element={<CoursePage />} />
    <Route path="instructors/:name" element={<InstructorPage />} />
    <Route path="about" element={<AboutPage />} />
  </>
);
