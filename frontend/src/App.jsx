import { Component, lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import ProtectedRoute from './components/ProtectedRoute';
import { Spinner } from './components/ui';
import { useScrollToTop } from './hooks/useScrollToTop';

// Route-level code splitting: previously every page (including the public
// marketing homepage) was bundled into one ~2.3MB chunk that also pulled in
// jsPDF, PptxGenJS, Leaflet, and html2canvas - libraries only the
// authenticated app actually uses. An anonymous visitor to the homepage
// was paying that entire download before seeing anything. Each import()
// below becomes its own chunk, loaded only when its route is actually
// visited.
const Login = lazy(() => import('./pages/auth/Login'));
const Register = lazy(() => import('./pages/auth/Register'));
const ForgotPassword = lazy(() => import('./pages/auth/ForgotPassword'));
const ResetPassword = lazy(() => import('./pages/auth/ResetPassword'));
const Landing = lazy(() => import('./pages/Landing'));
const HowItWorksPage = lazy(() => import('./pages/MarketingPages').then((m) => ({ default: m.HowItWorksPage })));
const FeaturesPage = lazy(() => import('./pages/MarketingPages').then((m) => ({ default: m.FeaturesPage })));
const PricingPage = lazy(() => import('./pages/MarketingPages').then((m) => ({ default: m.PricingPage }))); 
const ScanRedirect = lazy(() => import('./pages/ScanRedirect'));
const CmsPageView = lazy(() => import('./pages/CmsPageView'));
const Blog = lazy(() => import('./pages/Blog'));
const DocsLayout = lazy(() => import('./layouts/DocsLayout'));
const DocsHome = lazy(() => import('./pages/docs/DocsHome'));
const DocArticleView = lazy(() => import('./pages/docs/DocArticleView'));
const BlogPostView = lazy(() => import('./pages/BlogPostView'));

const DashboardLayout = lazy(() => import('./layouts/DashboardLayout'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const AssetsList = lazy(() => import('./pages/assets/AssetsList'));
const CategoriesPage = lazy(() => import('./pages/assets/CategoriesPage'));
const AssetCreate = lazy(() => import('./pages/assets/AssetCreate'));
const AssetDetail = lazy(() => import('./pages/assets/AssetDetail'));
const ScanPage = lazy(() => import('./pages/assets/ScanPage'));
const AssignmentsList = lazy(() => import('./pages/assignments/AssignmentsList'));
const DisposalCases = lazy(() => import('./pages/disposal/DisposalCases'));
const AssignmentCreate = lazy(() => import('./pages/assignments/AssignmentCreate'));
const LocationsPage = lazy(() => import('./pages/locations/LocationsPage'));
const TeamPage = lazy(() => import('./pages/TeamPage'));
const FeatureRequestsPage = lazy(() => import('./pages/FeatureRequestsPage'));
const BillingPage = lazy(() => import('./pages/settings/BillingPage'));
const SettingsPage = lazy(() => import('./pages/settings/SettingsPage'));

const SuperAdminLayout = lazy(() => import('./layouts/SuperAdminLayout'));
const AdminOverview = lazy(() => import('./pages/superadmin/AdminOverview'));
const AdminCompanies = lazy(() => import('./pages/superadmin/AdminCompanies'));
const CompanyDetail = lazy(() => import('./pages/superadmin/CompanyDetail'));
const AuditLogPage = lazy(() => import('./pages/superadmin/AuditLogPage'));
const ContentEditor = lazy(() => import('./pages/superadmin/ContentEditor'));
const Testimonials = lazy(() => import('./pages/superadmin/Testimonials'));
const Faqs = lazy(() => import('./pages/superadmin/Faqs'));
const FooterLinks = lazy(() => import('./pages/superadmin/FooterLinks'));
const CmsPages = lazy(() => import('./pages/superadmin/CmsPages'));
const BlogPosts = lazy(() => import('./pages/superadmin/BlogPosts'));
const BlogComments = lazy(() => import('./pages/superadmin/BlogComments'));
const Plans = lazy(() => import('./pages/superadmin/Plans'));
const Coupons = lazy(() => import('./pages/superadmin/Coupons'));
const Branding = lazy(() => import('./pages/superadmin/Branding'));
const Security = lazy(() => import('./pages/superadmin/Security'));
const EmailSettings = lazy(() => import('./pages/superadmin/EmailSettings'));
const PaymentSettings = lazy(() => import('./pages/superadmin/PaymentSettings'));

const COMPANY_ROLES = ['company_admin', 'manager', 'staff'];

function RouteFallback() {
  return <div className="min-h-screen flex items-center justify-center"><Spinner size={32} /></div>;
}

// Keep a failed lazy-loaded admin page from blanking the entire portal.
class RouteErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <div className="rounded-xl border border-red-200 bg-red-50 p-5 text-red-900" role="alert">
          <h2 className="font-semibold">This page could not be displayed</h2>
          <p className="mt-2 text-sm">The company page encountered a loading or rendering error. The rest of the admin portal should remain available.</p>
          <pre className="mt-3 max-h-40 overflow-auto whitespace-pre-wrap rounded-lg bg-white/70 p-3 text-xs">{String(this.state.error?.message || this.state.error)}</pre>
          <button type="button" className="mt-4 rounded-lg bg-primary-700 px-4 py-2 text-sm font-semibold text-white" onClick={() => window.location.reload()}>Reload page</button>
        </div>
      );
    }
    return this.props.children;
  }
}

/**
 * React Router doesn't reset scroll position on navigation by default - a
 * link clicked from partway down a page (e.g. "Try TraceHub today" near the
 * bottom of the docs homepage) would otherwise land on the new page already
 * scrolled to that same pixel offset, appearing to open "in the middle."
 * Rather than adding a manual window.scrollTo(0,0) to every individual page
 * (easy to miss on new pages), this applies the fix once, globally, for
 * every route change across the whole app.
 */
function GlobalScrollReset() {
  useScrollToTop();
  return null;
}

export default function App() {
  return (
    <BrowserRouter>
      <GlobalScrollReset />
      <ThemeProvider>
      <AuthProvider>
        <Toaster position="top-right" toastOptions={{ style: { fontSize: '14px' } }} />
        <Suspense fallback={<RouteFallback />}>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/how-it-works" element={<HowItWorksPage />} />
          <Route path="/features" element={<FeaturesPage />} />
          <Route path="/pricing" element={<PricingPage />} />
          <Route path="/pages/:slug" element={<CmsPageView />} />
          <Route path="/blog" element={<Blog />} />
          <Route path="/docs" element={<DocsLayout />}>
            <Route index element={<DocsHome />} />
            <Route path=":slug" element={<DocArticleView />} />
          </Route>
          <Route path="/blog/:slug" element={<BlogPostView />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/scan/:token" element={<ScanRedirect />} />

          <Route element={<ProtectedRoute roles={COMPANY_ROLES}><DashboardLayout /></ProtectedRoute>}>
            <Route path="dashboard" element={<Dashboard />} />
            <Route path="assets" element={<AssetsList />} />
            <Route path="categories" element={<CategoriesPage />} />
            <Route path="assets/new" element={<AssetCreate />} />
            <Route path="assets/:id" element={<AssetDetail />} />
            <Route path="scan" element={<ScanPage />} />
            <Route path="assignments" element={<AssignmentsList />} />
            <Route path="assignments/new" element={<AssignmentCreate />} />
            <Route path="disposal-cases" element={<DisposalCases />} />
            <Route path="locations" element={<LocationsPage />} />
            <Route path="reports" element={<Navigate to="/dashboard" replace />} />
            <Route path="team" element={<TeamPage />} />
            <Route path="feature-requests" element={<FeatureRequestsPage />} />
            <Route path="billing" element={<BillingPage />} />
            <Route path="settings" element={<SettingsPage />} />
          </Route>

          <Route path="/admin" element={<ProtectedRoute roles={['super_admin']}><SuperAdminLayout /></ProtectedRoute>}>
            <Route index element={<AdminOverview />} />
            <Route path="companies" element={<AdminCompanies />} />
            <Route path="companies/:id" element={<RouteErrorBoundary><CompanyDetail /></RouteErrorBoundary>} />
            <Route path="audit-log" element={<AuditLogPage />} />
            <Route path="content" element={<ContentEditor />} />
            <Route path="testimonials" element={<Testimonials />} />
            <Route path="faqs" element={<Faqs />} />
            <Route path="footer-links" element={<FooterLinks />} />
            <Route path="pages" element={<CmsPages />} />
            <Route path="blog" element={<BlogPosts />} />
            <Route path="blog-comments" element={<BlogComments />} />
            <Route path="plans" element={<Plans />} />
            <Route path="coupons" element={<Coupons />} />
            <Route path="branding" element={<Branding />} />
            <Route path="security" element={<Security />} />
            <Route path="email" element={<EmailSettings />} />
            <Route path="payments" element={<PaymentSettings />} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        </Suspense>
      </AuthProvider>
      </ThemeProvider>
    </BrowserRouter>
  );
}
