import { useEffect, useState } from 'react';
import { NavLink, Link, Outlet, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  LayoutDashboard, Boxes, Users, MapPin, ClipboardList, BarChart3, Tags,
  Settings, Bell, LogOut, Menu, X, ScanLine, CreditCard, Trash2, Lightbulb,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import client from '../api/client';
import TraceHubMark from '../components/TraceHubMark';
import { useScrollToTop } from '../hooks/useScrollToTop';
import AiChatWidget from '../components/AiChatWidget';
import { useTheme } from '../context/ThemeContext';
import ThemeSwitcher from '../components/ThemeSwitcher';
import LanguageSwitcher from '../components/LanguageSwitcher';

const NAV_ITEMS = [
  { to: '/dashboard', labelKey: 'nav.dashboard', icon: LayoutDashboard, roles: ['company_admin', 'manager', 'staff'] },
  { to: '/assets', labelKey: 'nav.assets', icon: Boxes, roles: ['company_admin', 'manager', 'staff'] },
  { to: '/categories', labelKey: 'Asset categories', icon: Tags, roles: ['company_admin', 'manager'] },
  { to: '/scan', labelKey: 'nav.scan', icon: ScanLine, roles: ['company_admin', 'manager', 'staff'] },
  { to: '/assignments', labelKey: 'nav.assignments', icon: ClipboardList, roles: ['company_admin', 'manager', 'staff'] },
  { to: '/disposal-cases', labelKey: 'nav.disposalCases', icon: Trash2, roles: ['company_admin', 'manager'] },
  { to: '/locations', labelKey: 'nav.locations', icon: MapPin, roles: ['company_admin', 'manager'] },
  { to: '/reports', labelKey: 'nav.reports', icon: BarChart3, roles: ['company_admin', 'manager'] },
  { to: '/team', labelKey: 'nav.team', icon: Users, roles: ['company_admin', 'manager'] },
  { to: '/feature-requests', labelKey: 'nav.featureRequests', icon: Lightbulb, roles: ['company_admin', 'manager', 'staff'] },
  { to: '/billing', labelKey: 'nav.billing', icon: CreditCard, roles: ['company_admin'] },
  { to: '/settings', labelKey: 'nav.settings', icon: Settings, roles: ['company_admin', 'manager', 'staff'] },
];

export default function DashboardLayout() {
  const { user, company, logout } = useAuth();
  const { theme } = useTheme();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const mainRef = useScrollToTop();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    let active = true;
    client.get('/notifications').then(({ data }) => {
      if (active) { setNotifications(data.notifications); setUnreadCount(data.unreadCount); }
    }).catch(() => {});
    return () => { active = false; };
  }, []);

  const markAllRead = async () => {
    await client.post('/notifications/read-all');
    setUnreadCount(0);
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
  };

  const items = NAV_ITEMS.filter((i) => !user || i.roles.includes(user.role));

  return (
    <div className="th-app-shell th-portal-shell flex" data-theme={theme}>
      {/* Sidebar */}
      <aside className={`th-portal-sidebar fixed z-30 inset-y-0 left-0 w-64 bg-primary-800 text-white flex flex-col transition-transform ${mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}>
        <div className="h-16 flex items-center px-5 border-b border-white/10">
          <Link to="/dashboard" title="Company dashboard">
            <TraceHubMark size={36} withWordmark tone="white" />
          </Link>
          <button className="ml-auto lg:hidden text-white/70" onClick={() => setMobileOpen(false)}><X size={20} /></button>
        </div>
        <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-1">
          {items.map(({ to, labelKey, icon: Icon }) => (
            <NavLink
              key={to} to={to} onClick={() => setMobileOpen(false)}
              className={({ isActive }) => `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                isActive ? 'bg-white/10 text-white' : 'text-[#D1E1F3]/80 hover:bg-white/5 hover:text-white'
              }`}
            >
              <Icon size={18} />
              {t(labelKey)}
            </NavLink>
          ))}
        </nav>
        <div className="p-3 border-t border-white/10">
          <div className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm">
            <div className="h-8 w-8 rounded-full bg-secondary flex items-center justify-center font-semibold text-primary-800 text-xs shrink-0">
              {user?.firstName?.[0]}{user?.lastName?.[0]}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium text-white">{user?.firstName} {user?.lastName}</p>
              <p className="truncate text-xs text-primary-200/70 capitalize">{user?.role?.replace('_', ' ')}</p>
            </div>
          </div>
        </div>
      </aside>

      {mobileOpen && <div className="fixed inset-0 bg-black/30 z-20 lg:hidden" onClick={() => setMobileOpen(false)} />}

      {/* Main column */}
      <div className="th-portal-main flex-1 flex flex-col min-w-0 min-h-0">
        <header
          className="th-portal-header h-16 min-h-16 border-b flex items-center gap-3 sm:gap-4 px-3 sm:px-6 sticky top-0 z-10"
          style={{ background: 'rgb(var(--th-surface))', borderColor: 'rgb(var(--th-border))' }}
        >
          <button className="lg:hidden text-ink/70" onClick={() => setMobileOpen(true)}><Menu size={22} /></button>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-ink truncate">{company?.name}</p>
            {company?.status === 'trial' && <p className="text-xs text-secondary-dark">Free trial active</p>}
          </div>
          <LanguageSwitcher />
          <ThemeSwitcher />
          <a
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center px-4 py-1 rounded-full bg-primary-700 text-white border border-primary-700 hover:bg-primary-800 hover:border-primary-800 transition-colors whitespace-nowrap shadow-sm"
              title="Open the public TraceHub website in a new tab"
            >
              <span className="hidden sm:inline text-xs font-semibold">Visit Public Website</span>
              <span className="sm:hidden text-xs font-semibold">Website</span>
            </a>
          <div className="relative">
            <button onClick={() => setNotifOpen((o) => !o)} className="relative text-ink/60 hover:text-ink p-2 rounded-full hover:bg-primary-50">
              <Bell size={20} />
              {unreadCount > 0 && <span className="absolute top-1 right-1 h-2 w-2 rounded-full bg-red-500" />}
            </button>
            {notifOpen && (
              <div className="absolute right-0 mt-2 w-80 max-h-96 overflow-y-auto rounded-xl shadow-lg border z-20" style={{ background: 'rgb(var(--th-surface))', borderColor: 'rgb(var(--th-border))' }}>
                <div className="flex items-center justify-between px-4 py-3 border-b border-primary-50">
                  <span className="text-sm font-semibold">Notifications</span>
                  <button onClick={markAllRead} className="text-xs text-secondary hover:underline">Mark all read</button>
                </div>
                {notifications.length === 0 ? (
                  <p className="p-4 text-sm text-ink/50 text-center">No notifications yet</p>
                ) : notifications.map((n) => (
                  <div key={n.id} className={`px-4 py-3 border-b border-primary-50 last:border-0 ${!n.isRead ? 'bg-primary-50/50' : ''}`}>
                    <p className="text-sm font-medium text-ink">{n.title}</p>
                    <p className="text-xs text-ink/60 mt-0.5">{n.body}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
          <button onClick={logout} title="Log out" aria-label="Log out" className="text-ink/60 hover:text-red-600 p-2 rounded-full hover:bg-red-50 transition-colors">
            <LogOut size={19} />
          </button>
        </header>
        <main ref={mainRef} className="th-portal-content flex-1 min-h-0 overflow-y-auto overflow-x-hidden p-3 sm:p-5 lg:p-6 max-w-[1400px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
      <AiChatWidget />
    </div>
  );
}
