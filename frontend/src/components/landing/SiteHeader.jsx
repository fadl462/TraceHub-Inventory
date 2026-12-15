import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import TraceHubMark from '../TraceHubMark';
import LanguageSwitcher from '../LanguageSwitcher';
import { useAuth } from '../../context/AuthContext';

export default function SiteHeader() {
  const { user } = useAuth();
  const { t } = useTranslation();
  const SECTIONS = [
    { to: '/how-it-works', label: t('siteHeader.howItWorks') },
    { to: '/features', label: t('siteHeader.features') },
    { to: '/pricing', label: t('siteHeader.pricing') },
  ];

  return (
    <header className="sticky top-0 z-40 bg-surface/80 backdrop-blur border-b border-ink/5">
      <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-4">
        <Link to="/"><TraceHubMark size={30} withWordmark /></Link>
        <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-ink/70">
          {SECTIONS.map((s) => (
            <Link key={s.to} to={s.to} className="hover:text-ink transition-colors">{s.label}</Link>
          ))}
          <Link to="/blog" className="hover:text-ink transition-colors">{t('siteHeader.blog')}</Link>
        </nav>
        <div className="flex items-center gap-2">
          <LanguageSwitcher />
          {user ? (
            <Link
              to={user.role === 'super_admin' ? '/admin' : '/dashboard'}
              className="inline-flex items-center gap-1.5 bg-primary text-white text-sm font-semibold px-4 py-2 rounded-lg hover:bg-primary-600 transition-colors"
            >
              {t('common.goToDashboard')}
            </Link>
          ) : (
            <div className="flex items-center gap-3">
              <Link to="/login" className="hidden sm:inline text-sm font-medium text-ink/70 hover:text-ink transition-colors">{t('common.login')}</Link>
              <Link
                to="/register"
                className="inline-flex items-center gap-1.5 bg-primary text-white text-sm font-semibold px-4 py-2 rounded-lg hover:bg-primary-600 transition-colors"
              >
                {t('common.getStartedFree')}
              </Link>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
