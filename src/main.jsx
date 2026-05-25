import React from 'react'
import ReactDOM from 'react-dom/client'
import { Toaster } from "@/components/ui/toaster"
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter as Router, Route, Routes } from 'react-router-dom';
import { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import '../index.css'

import Layout from './Layout.jsx';
import UserNotRegisteredError from './UserNotRegisteredError.jsx';

import CasDashboard from '../pages/CasDashboard';
import NewAssessment from '../pages/NewAssessment';
import AssessmentList from '../pages/AssessmentList';
import AssessmentDetail from '../pages/AssessmentDetail';
import UserManagement from '../pages/UserManagement';
import AuditLogPage from '../pages/AuditLogPage';
import SocialPressureDashboard from '../pages/SocialPressureDashboard';
import ScorerControlDashboard from '../pages/ScorerControlDashboard';
import ExportCenter from '../pages/ExportCenter';
import AlgorithmDetection from '../pages/AlgorithmDetection';
import SIADashboard from '../pages/SIADashboard';
import ApprovalQueue from '../pages/ApprovalQueue';
import AssessorQueue from '../pages/AssessorQueue';
import TikTokCASAssessment from '../pages/TikTokCASAssessment';

const queryClient = new QueryClient({ defaultOptions: { queries: { retry: 1, staleTime: 30000 } } });

function AppContent() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notRegistered, setNotRegistered] = useState(false);

  useEffect(() => {
    base44.auth.me()
      .then(u => { setUser(u); setLoading(false); })
      .catch(err => {
        setLoading(false);
        const msg = err?.message || '';
        if (msg.includes('not registered') || err?.response?.status === 403) {
          setNotRegistered(true);
        } else {
          base44.auth.redirectToLogin(window.location.pathname);
        }
      });
  }, []);

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <div className="text-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600 mx-auto mb-3" />
        <p className="text-muted-foreground text-sm">Loading CAS Platform...</p>
      </div>
    </div>
  );

  if (notRegistered) return <UserNotRegisteredError />;

  return (
    <Routes>
      <Route element={<Layout user={user} />}>
        <Route path="/" element={<CasDashboard />} />
        <Route path="/assessments" element={<AssessmentList />} />
        <Route path="/new-assessment" element={<NewAssessment />} />
        <Route path="/assessment/:id" element={<AssessmentDetail />} />
        <Route path="/users" element={<UserManagement />} />
        <Route path="/audit-log" element={<AuditLogPage />} />
        <Route path="/social-pressure" element={<SocialPressureDashboard />} />
        <Route path="/scorer-control" element={<ScorerControlDashboard />} />
        <Route path="/export-center" element={<ExportCenter />} />
        <Route path="/algorithm-detection" element={<AlgorithmDetection />} />
        <Route path="/sia-dashboard" element={<SIADashboard />} />
        <Route path="/approval-queue" element={<ApprovalQueue />} />
        <Route path="/assessor-queue" element={<AssessorQueue />} />
        <Route path="/tiktok-assessment" element={<TikTokCASAssessment />} />
      </Route>
      <Route path="*" element={<div className="p-8 text-center"><h1 className="text-2xl font-bold">Page not found</h1></div>} />
    </Routes>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <Router>
        <AppContent />
        <Toaster />
      </Router>
    </QueryClientProvider>
  );
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)