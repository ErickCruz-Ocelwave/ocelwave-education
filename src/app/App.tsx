import { lazy, Suspense } from 'react';
import { useTranslation } from 'react-i18next';
import { Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from './ProtectedRoute';
import { CursorAura } from '../components/CursorAura';
import { LegalAcceptanceGate } from '../components/LegalAcceptanceGate';
import { ScrollToTop } from '../components/ScrollToTop';
import { SiteFooter } from '../components/SiteFooter';
import { SiteHeader } from '../components/SiteHeader';
import { AuthPage } from '../pages/AuthPage';
import { LandingPage } from '../pages/LandingPage';
import { ComingSoonPage } from '../pages/ComingSoonPage';
import { PrivacyPage, TermsPage } from '../pages/LegalPages';
const AuthCallbackPage = lazy(() => import('../pages/AuthCallbackPage').then((module) => ({ default: module.AuthCallbackPage })));
const PasswordRecoveryPage = lazy(() => import('../pages/PasswordRecoveryPage').then((module) => ({ default: module.PasswordRecoveryPage })));

const AboutPage = lazy(() => import('../pages/AboutPage').then((module) => ({ default: module.AboutPage })));
const AccountDashboardPage = lazy(() => import('../pages/AccountDashboardPage').then((module) => ({ default: module.AccountDashboardPage })));
const CommunityModerationPage = lazy(() => import('../pages/CommunityModerationPage').then((module) => ({ default: module.CommunityModerationPage })));
const CommunitiesPage = lazy(() => import('../pages/CommunitiesPage').then((module) => ({ default: module.CommunitiesPage })));
const AdminResourceEditorPage = lazy(() => import('../pages/AdminResourceEditorPage').then((module) => ({ default: module.AdminResourceEditorPage })));
const AdminResourcesPage = lazy(() => import('../pages/AdminResourcesPage').then((module) => ({ default: module.AdminResourcesPage })));
const AdminSponsorsPage = lazy(() => import('../pages/AdminSponsorsPage').then((module) => ({ default: module.AdminSponsorsPage })));
const AdminPeoplePage = lazy(() => import('../pages/AdminPeoplePage').then((module) => ({ default: module.AdminPeoplePage })));
const LibraryPage = lazy(() => import('../pages/LibraryPage').then((module) => ({ default: module.LibraryPage })));
const ProfilePage = lazy(() => import('../pages/ProfilePage').then((module) => ({ default: module.ProfilePage })));
const ResourceDetailPage = lazy(() => import('../pages/ResourceDetailPage').then((module) => ({ default: module.ResourceDetailPage })));

export default function App() {
  const { i18n } = useTranslation();
  return (
    <>
      <ScrollToTop />
      <CursorAura />
      <LegalAcceptanceGate>
      <SiteHeader />
      <main>
        <Suspense fallback={<div className="route-status" role="status">{i18n.language.startsWith('en') ? 'Loading…' : 'Cargando…'}</div>}>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/library" element={<LibraryPage />} />
            <Route path="/resource/:slug" element={<ResourceDetailPage />} />
            <Route path="/community" element={<CommunitiesPage />} />
            <Route path="/community/:slug" element={<CommunitiesPage />} />
            <Route path="/profile/:username" element={<ProfilePage />} />
            <Route path="/login" element={<AuthPage mode="login" />} />
            <Route path="/register" element={<AuthPage mode="register" />} />
            <Route path="/auth/callback" element={<AuthCallbackPage />} />
            <Route path="/forgot-password" element={<PasswordRecoveryPage mode="request" />} />
            <Route path="/reset-password" element={<PasswordRecoveryPage mode="update" />} />
            <Route element={<ProtectedRoute />}>
              <Route path="/account" element={<AccountDashboardPage />} />
              <Route path="/admin/resources" element={<AdminResourcesPage />} />
              <Route path="/admin/resources/new" element={<AdminResourceEditorPage />} />
              <Route path="/admin/resources/:resourceId/edit" element={<AdminResourceEditorPage />} />
              <Route path="/admin/community" element={<CommunityModerationPage />} />
              <Route path="/admin/sponsors" element={<AdminSponsorsPage />} />
              <Route path="/admin/users" element={<AdminPeoplePage />} />
            </Route>
            <Route path="/privacy" element={<PrivacyPage />} />
            <Route path="/terms" element={<TermsPage />} />
            <Route path="*" element={<ComingSoonPage section="notFound" />} />
          </Routes>
        </Suspense>
      </main>
      <SiteFooter />
      </LegalAcceptanceGate>
    </>
  );
}
