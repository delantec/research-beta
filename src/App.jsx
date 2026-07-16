import './App.css'
import { Toaster } from "@/components/ui/toaster"
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClientInstance } from '@/lib/query-client'
import VisualEditAgent from '@/lib/VisualEditAgent'
import NavigationTracker from '@/lib/NavigationTracker'
import { pagesConfig } from './pages.config'
import { BrowserRouter as Router, Route, Routes, useLocation, Navigate } from 'react-router-dom';
import PageNotFound from './lib/PageNotFound';
import { AuthProvider, useAuth } from '@/lib/AuthContext';
import UserNotRegisteredError from '@/components/UserNotRegisteredError';
import ProtectedRoute from '@/components/ProtectedRoute';

// Auth pages
import Login from './pages/Login';
import Register from './pages/Register';
import ForgotPassword from './pages/ForgotPassword';
import ResetPassword from './pages/ResetPassword';

// CAS Platform pages
import ComingSoon from './pages/ComingSoon';
import Signup from './pages/Signup';
import ProfileSetup from './pages/ProfileSetup';
import ProfileSettings from './pages/ProfileSettings';
import CasDashboard from './pages/CasDashboard';
import NewAssessment from './pages/NewAssessment';
import AssessmentList from './pages/AssessmentList';
import AssessmentDetail from './pages/AssessmentDetail';
import UserManagement from './pages/UserManagement';
import AuditLogPage from './pages/AuditLogPage';
import Layout from './Layout.jsx';
import SocialPressureDashboard from './pages/SocialPressureDashboard';
import ExportCenter from './pages/ExportCenter';
import AlgorithmDetection from './pages/AlgorithmDetection';
import SIADashboard from './pages/SIADashboard';
import ApprovalQueue from './pages/ApprovalQueue';
import AssessorQueue from './pages/AssessorQueue';
import CASAPIAssessment from './pages/CASAPIAssessment';
import DSARiskDashboard from './pages/DSARiskDashboard';
import ComparisonDashboard from './pages/ComparisonDashboard';
import Messaging from './pages/Messaging';
import ASMScoring from './pages/ASMScoring';
import EnterpriseDashboard from './pages/EnterpriseDashboard';
import EnterpriseAssessmentDetail from './pages/EnterpriseAssessmentDetail';
import EnterpriseAssessmentsList from './pages/EnterpriseAssessmentsList';
import EconomicImpactAnalyses from './pages/EconomicImpactAnalyses';
import EconomicImpactDetail from './pages/EconomicImpactDetail';
import EconomicImpactComparisons from './pages/EconomicImpactComparisons';
import EconomicImpactComparisonDetail from './pages/EconomicImpactComparisonDetail';
import ExportApprovals from './pages/ExportApprovals';
import AdminAccess from './pages/AdminAccess';
import PageAccessGuard from './components/cas/PageAccessGuard';
import UserDashboardView from './pages/UserDashboardView';
import PrivacyPolicy from './pages/PrivacyPolicy';
import Analytics from './pages/Analytics';
import ResearchDashboard from './pages/ResearchDashboard';
import ResearchPortal from './pages/ResearchPortal';


const { Pages, mainPage } = pagesConfig;
const mainPageKey = mainPage ?? Object.keys(Pages)[0];
const MainPage = mainPageKey ? Pages[mainPageKey] : <></>;

const LayoutWrapper = ({ children, currentPageName }) =>
  <Layout currentPageName={currentPageName}>
    <PageAccessGuard>{children}</PageAccessGuard>
  </Layout>;

const AuthenticatedApp = () => {
  const { isLoadingAuth, isLoadingPublicSettings, isAuthenticated, isProfileComplete, user } = useAuth();
  const location = useLocation();

  const authPaths = ['/login', '/register', '/forgot-password', '/reset-password'];

  // Coming Soon — shown regardless of auth state
  if (location.pathname === '/' || location.pathname === '/coming-soon') {
    return <ComingSoon />;
  }

  // Public auth pages — always accessible without login
  if (authPaths.includes(location.pathname)) {
    return (
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />
      </Routes>
    );
  }

  if (isLoadingPublicSettings || isLoadingAuth) {
    return (
      <div className="fixed inset-0 flex items-center justify-center bg-white">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin" />
          <p className="text-sm text-slate-500 font-medium">Loading Cognitive Attentional Standard...</p>
        </div>
      </div>
    );
  }

  // Force profile completion for authenticated researchers only (never admins)
  if (isAuthenticated && (user?.role === 'researcher' || user?.role === 'ideas_researcher') && !isProfileComplete && location.pathname !== '/signup') {
    return <ProfileSetup />;
  }

  return (
    <Routes>
      {/* All app routes require authentication — unauthenticated users land on /login */}
      <Route element={<ProtectedRoute unauthenticatedElement={<Navigate to="/login" replace />} />}>
        {/* CAS Platform routes — wrapped in Layout */}
        <Route path="/signup" element={<Signup />} />
        <Route path="/profile-setup" element={<ProfileSetup />} />
        <Route path="/profile-settings" element={<LayoutWrapper currentPageName="ProfileSettings"><ProfileSettings /></LayoutWrapper>} />
        <Route path="/cas-dashboard" element={<LayoutWrapper currentPageName="CasDashboard"><CasDashboard /></LayoutWrapper>} />
        <Route path="/new-assessment" element={<LayoutWrapper currentPageName="NewAssessment"><NewAssessment /></LayoutWrapper>} />
        <Route path="/assessments" element={<LayoutWrapper currentPageName="AssessmentList"><AssessmentList /></LayoutWrapper>} />
        <Route path="/assessment/:id" element={<LayoutWrapper currentPageName="AssessmentDetail"><AssessmentDetail /></LayoutWrapper>} />
        <Route path="/user-management" element={<LayoutWrapper currentPageName="UserManagement"><UserManagement /></LayoutWrapper>} />
        <Route path="/user-dashboard/:id" element={<LayoutWrapper currentPageName="UserDashboardView"><UserDashboardView /></LayoutWrapper>} />
        <Route path="/audit-log" element={<LayoutWrapper currentPageName="AuditLogPage"><AuditLogPage /></LayoutWrapper>} />
        <Route path="/social-pressure" element={<LayoutWrapper currentPageName="SocialPressureDashboard"><SocialPressureDashboard /></LayoutWrapper>} />
        <Route path="/export" element={<LayoutWrapper currentPageName="ExportCenter"><ExportCenter /></LayoutWrapper>} />
        <Route path="/algorithm-detection" element={<LayoutWrapper currentPageName="AlgorithmDetection"><AlgorithmDetection /></LayoutWrapper>} />
        <Route path="/sia-dashboard" element={<LayoutWrapper currentPageName="SIADashboard"><SIADashboard /></LayoutWrapper>} />
        <Route path="/approval-queue" element={<LayoutWrapper currentPageName="ApprovalQueue"><ApprovalQueue /></LayoutWrapper>} />
        <Route path="/assessor-queue" element={<LayoutWrapper currentPageName="AssessorQueue"><AssessorQueue /></LayoutWrapper>} />
        <Route path="/tiktok-cas" element={<CASAPIAssessment />} />
        <Route path="/dsa-risk" element={<LayoutWrapper currentPageName="DSARiskDashboard"><DSARiskDashboard /></LayoutWrapper>} />
        <Route path="/comparison" element={<LayoutWrapper currentPageName="ComparisonDashboard"><ComparisonDashboard /></LayoutWrapper>} />
        <Route path="/messaging" element={<LayoutWrapper currentPageName="Messaging"><Messaging /></LayoutWrapper>} />
        <Route path="/asm-scoring" element={<LayoutWrapper currentPageName="ASMScoring"><ASMScoring /></LayoutWrapper>} />
        <Route path="/enterprise-dashboard" element={<LayoutWrapper currentPageName="EnterpriseDashboard"><EnterpriseDashboard /></LayoutWrapper>} />
        <Route path="/enterprise-assessment/:id" element={<LayoutWrapper currentPageName="EnterpriseAssessmentDetail"><EnterpriseAssessmentDetail /></LayoutWrapper>} />
        <Route path="/enterprise-assessments" element={<LayoutWrapper currentPageName="EnterpriseAssessmentsList"><EnterpriseAssessmentsList /></LayoutWrapper>} />
        <Route path="/economic-impact-analyses" element={<LayoutWrapper currentPageName="EconomicImpactAnalyses"><EconomicImpactAnalyses /></LayoutWrapper>} />
        <Route path="/economic-impact-analysis/:id" element={<LayoutWrapper currentPageName="EconomicImpactDetail"><EconomicImpactDetail /></LayoutWrapper>} />
        <Route path="/economic-impact-comparisons" element={<LayoutWrapper currentPageName="EconomicImpactComparisons"><EconomicImpactComparisons /></LayoutWrapper>} />
        <Route path="/economic-impact-comparison/:id" element={<LayoutWrapper currentPageName="EconomicImpactComparisonDetail"><EconomicImpactComparisonDetail /></LayoutWrapper>} />
        <Route path="/export-approvals" element={<LayoutWrapper currentPageName="ExportApprovals"><ExportApprovals /></LayoutWrapper>} />
        <Route path="/admin" element={<AdminAccess />} />
        <Route path="/privacy-policy" element={<LayoutWrapper currentPageName="PrivacyPolicy"><PrivacyPolicy /></LayoutWrapper>} />
        <Route path="/analytics" element={<LayoutWrapper currentPageName="Analytics"><Analytics /></LayoutWrapper>} />
        <Route path="/research-dashboard" element={<LayoutWrapper currentPageName="ResearchDashboard"><ResearchDashboard /></LayoutWrapper>} />
        <Route path="/research-portal" element={<LayoutWrapper currentPageName="ResearchPortal"><ResearchPortal /></LayoutWrapper>} />

        {/* Legacy pages from pagesConfig */}
        {Object.entries(Pages).map(([path, Page]) => (
          <Route key={path} path={`/${path}`} element={<LayoutWrapper currentPageName={path}><Page /></LayoutWrapper>} />
        ))}
      </Route>

      <Route path="*" element={<PageNotFound />} />
    </Routes>
  );
};

function App() {
  return (
    <AuthProvider>
      <QueryClientProvider client={queryClientInstance}>
        <Router>
          <NavigationTracker />
          <AuthenticatedApp />
        </Router>
        <Toaster />
        <VisualEditAgent />
      </QueryClientProvider>
    </AuthProvider>
  )
}

export default App