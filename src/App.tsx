import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { DemoProvider } from "@/context/DemoContext";
import { DashboardLayout } from "@/layouts/DashboardLayout";
import { OverviewPage } from "@/pages/OverviewPage";
import { PublicSeoCheckerPage } from "@/pages/PublicSeoCheckerPage";
import { ProjectsPage } from "@/pages/ProjectsPage";
import { RankTrackerPage } from "@/pages/RankTrackerPage";
import { IndexCheckerPage } from "@/pages/IndexCheckerPage";
import { PageSpeedPage } from "@/pages/PageSpeedPage";
import { KeywordResearchPage } from "@/pages/KeywordResearchPage";
import { ContentAuditPage } from "@/pages/ContentAuditPage";
import { TechnicalAuditPage } from "@/pages/TechnicalAuditPage";
import { CompetitorAnalysisPage } from "@/pages/CompetitorAnalysisPage";
import { ReportsPage } from "@/pages/ReportsPage";
import { SettingsPage } from "@/pages/SettingsPage";

export function App() {
  return (
    <DemoProvider>
      <BrowserRouter>
        <DashboardLayout>
          <Routes>
            <Route path="/" element={<OverviewPage />} />
            <Route path="/seo-checker" element={<PublicSeoCheckerPage />} />
            <Route path="/projects" element={<ProjectsPage />} />
            <Route path="/rank-tracker" element={<RankTrackerPage />} />
            <Route path="/index-checker" element={<IndexCheckerPage />} />
            <Route path="/pagespeed" element={<PageSpeedPage />} />
            <Route path="/keyword-research" element={<KeywordResearchPage />} />
            <Route path="/content-audit" element={<ContentAuditPage />} />
            <Route path="/technical-audit" element={<TechnicalAuditPage />} />
            <Route path="/competitors" element={<CompetitorAnalysisPage />} />
            <Route path="/reports" element={<ReportsPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </DashboardLayout>
      </BrowserRouter>
    </DemoProvider>
  );
}

export default App;
