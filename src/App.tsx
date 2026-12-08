import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ErrorBoundary } from './components/ErrorBoundary';
import { UniverseProvider } from './context/UniverseContext';
import { DashboardLayout } from './layouts/DashboardLayout';
import { CoursesPage } from './pages/CoursesPage';
import { DashboardPage } from './pages/DashboardPage';
import { DepartmentsPage } from './pages/DepartmentsPage';
import { FacultyPage } from './pages/FacultyPage';
import { InferenceEnginePage } from './pages/InferenceEnginePage';
import { KnowledgeBasePage } from './pages/KnowledgeBasePage';
import { KnowledgeGraphPage } from './pages/KnowledgeGraphPage';
import { QueryEnginePage } from './pages/QueryEnginePage';
import { RelationshipsPage } from './pages/RelationshipsPage';
import { RuleManagementPage } from './pages/RuleManagementPage';
import { SettingsPage } from './pages/SettingsPage';
import { StudentsPage } from './pages/StudentsPage';

export default function App() {
  return (
    <ErrorBoundary>
      <UniverseProvider>
        <BrowserRouter>
          <DashboardLayout>
            <Routes>
              <Route path="/" element={<DashboardPage />} />
              <Route path="/students" element={<StudentsPage />} />
              <Route path="/faculty" element={<FacultyPage />} />
              <Route path="/departments" element={<DepartmentsPage />} />
              <Route path="/courses" element={<CoursesPage />} />
              <Route path="/relationships" element={<RelationshipsPage />} />
              <Route path="/knowledge-base" element={<KnowledgeBasePage />} />
              <Route path="/query" element={<QueryEnginePage />} />
              <Route path="/inference" element={<InferenceEnginePage />} />
              <Route path="/graph" element={<KnowledgeGraphPage />} />
              <Route path="/rules" element={<RuleManagementPage />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </DashboardLayout>
        </BrowserRouter>
      </UniverseProvider>
    </ErrorBoundary>
  );
}
