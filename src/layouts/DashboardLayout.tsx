import React, { useMemo, useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  Bell,
  BookOpen,
  Building2,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Database,
  GitBranch,
  GraduationCap,
  LayoutDashboard,
  Link2,
  LogIn,
  LogOut,
  Menu,
  MessageSquareCode,
  Scale,
  Search,
  Settings,
  Users,
  X,
} from 'lucide-react';
import { useUniverse } from '../context/UniverseContext';
import { formatDateTime } from '../utils/formatters';

interface NavItem {
  to: string;
  label: string;
  icon: React.FC<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/students', label: 'Students', icon: GraduationCap },
  { to: '/faculty', label: 'Faculty', icon: Users },
  { to: '/departments', label: 'Departments', icon: Building2 },
  { to: '/courses', label: 'Courses', icon: BookOpen },
  { to: '/relationships', label: 'Relationships', icon: Link2 },
  { to: '/knowledge-base', label: 'Knowledge Base', icon: Database },
  { to: '/query', label: 'Query Engine', icon: MessageSquareCode },
  { to: '/inference', label: 'Inference Engine', icon: Cpu },
  { to: '/graph', label: 'Knowledge Graph', icon: GitBranch },
  { to: '/rules', label: 'Rule Management', icon: Scale },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export const DashboardLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    firebaseUser,
    userProfile,
    isDemoMode,
    students,
    faculty,
    departments,
    courses,
    facts,
    notifications,
    markAllNotificationsRead,
    signInWithGoogle,
    signOutUser,
    toastMessage,
    clearToast,
    errorBanner,
    clearError,
  } = useUniverse();

  const navigate = useNavigate();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [showNotifPanel, setShowNotifPanel] = useState(false);

  const unreadCount = notifications.filter((n) => n.unread).length;

  const searchResults = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return [];
    const results: Array<{ label: string; meta: string; route: string }> = [];

    students
      .filter((s) => s.fullName.toLowerCase().includes(q) || s.departmentName.toLowerCase().includes(q))
      .slice(0, 3)
      .forEach((s) => results.push({ label: s.fullName, meta: `Student · ${s.departmentName}`, route: '/students' }));

    faculty
      .filter((f) => f.fullName.toLowerCase().includes(q) || f.specialization.toLowerCase().includes(q))
      .slice(0, 3)
      .forEach((f) => results.push({ label: f.fullName, meta: `Faculty · ${f.departmentName}`, route: '/faculty' }));

    departments
      .filter((d) => d.departmentName.toLowerCase().includes(q))
      .slice(0, 2)
      .forEach((d) => results.push({ label: d.departmentName, meta: 'Department', route: '/departments' }));

    courses
      .filter((c) => c.courseName.toLowerCase().includes(q) || c.courseCode.toLowerCase().includes(q))
      .slice(0, 3)
      .forEach((c) => results.push({ label: c.courseName, meta: `Course · ${c.courseCode}`, route: '/courses' }));

    facts
      .filter(
        (f) =>
          f.predicate.toLowerCase().includes(q) ||
          f.subjectLabel.toLowerCase().includes(q) ||
          f.objectLabel.toLowerCase().includes(q)
      )
      .slice(0, 3)
      .forEach((f) =>
        results.push({
          label: `${f.predicate}(${f.subjectLabel}, ${f.objectLabel})`,
          meta: 'Stored Fact',
          route: '/knowledge-base',
        })
      );

    return results.slice(0, 8);
  }, [courses, departments, facts, faculty, searchTerm, students]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchTerm.trim()) return;
    if (searchTerm.trim().endsWith('?') || searchTerm.trim().split(' ').length >= 3) {
      navigate('/query', { state: { initialQuestion: searchTerm.trim() } });
      setSearchTerm('');
    } else if (searchResults.length > 0) {
      navigate(searchResults[0].route);
      setSearchTerm('');
    } else {
      navigate('/knowledge-base');
      setSearchTerm('');
    }
  };

  return (
    <div className="min-h-screen bg-[#080808] text-white flex">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:flex flex-col border-r border-[#303030] bg-[#0D0D0D] transition-[width] duration-200 shrink-0 ${
          sidebarCollapsed ? 'w-20' : 'w-64'
        }`}
      >
        <div className="h-16 px-4 border-b border-[#303030] flex items-center justify-between gap-2">
          <NavLink to="/" className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-[#FFD600] text-[#080808] flex items-center justify-center shrink-0">
              <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" aria-hidden="true">
                <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2.2" />
                <path d="M8.5 7.5v5.2a3.5 3.5 0 0 0 7 0V7.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
              </svg>
            </div>
            {!sidebarCollapsed && (
              <span className="text-lg font-bold tracking-tight text-white whitespace-nowrap">
                UNIVERSE
              </span>
            )}
          </NavLink>
          <button
            type="button"
            onClick={() => setSidebarCollapsed((c) => !c)}
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="p-1.5 rounded-md text-[#A3A3A3] hover:text-[#FFD600] hover:bg-[#1E1E1E] transition-colors shrink-0"
          >
            {sidebarCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        </div>

        <nav aria-label="Primary Navigation" className="flex-1 overflow-y-auto py-4 px-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                title={sidebarCollapsed ? item.label : undefined}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-[#FFD600] text-[#080808] font-semibold'
                      : 'text-[#A3A3A3] hover:text-white hover:bg-[#1E1E1E]'
                  }`
                }
              >
                <Icon className="w-4 h-4 shrink-0" />
                {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
              </NavLink>
            );
          })}
        </nav>

        <div className="p-3 border-t border-[#303030]">
          {!sidebarCollapsed ? (
            <div className="text-xs text-[#A3A3A3] px-2 py-1.5">
              <div className="font-medium text-white">
                {isDemoMode ? 'Demonstration Sandbox' : 'Cloud Firestore Sync'}
              </div>
              <div className="mt-0.5 truncate">
                {isDemoMode ? 'Local KRR Demo Dataset' : userProfile?.role === 'admin' ? 'Administrator Access' : 'Standard Access'}
              </div>
            </div>
          ) : (
            <div className="text-center text-[11px] font-mono text-[#FFD600]">KRR</div>
          )}
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/75"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-72 max-w-[85vw] bg-[#0D0D0D] border-r border-[#303030] flex flex-col z-10">
            <div className="h-16 px-4 border-b border-[#303030] flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-[#FFD600] text-[#080808] flex items-center justify-center">
                  <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" aria-hidden="true">
                    <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2.2" />
                    <path d="M8.5 7.5v5.2a3.5 3.5 0 0 0 7 0V7.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
                  </svg>
                </div>
                <span className="text-lg font-bold text-white">UNIVERSE</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="p-2 rounded-lg text-[#A3A3A3] hover:text-white hover:bg-[#1E1E1E]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav aria-label="Mobile Navigation" className="flex-1 overflow-y-auto py-4 px-3 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === '/'}
                    onClick={() => setMobileMenuOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                        isActive
                          ? 'bg-[#FFD600] text-[#080808] font-semibold'
                          : 'text-[#A3A3A3] hover:text-white hover:bg-[#1E1E1E]'
                      }`
                    }
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Header */}
        <header className="h-16 border-b border-[#303030] bg-[#0D0D0D]/95 backdrop-blur-sm px-4 lg:px-6 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 flex-1 max-w-xl">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 rounded-lg border border-[#303030] bg-[#141414] text-white hover:border-[#FFD600]"
            >
              <Menu className="w-5 h-5" />
            </button>

            <form onSubmit={handleSearchSubmit} className="relative flex-1">
              <label htmlFor="global-universe-search" className="sr-only">
                Search knowledge base or ask a question
              </label>
              <Search className="w-4 h-4 text-[#A3A3A3] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="global-universe-search"
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search entities, facts, or type a question..."
                className="w-full h-10 pl-9 pr-4 rounded-lg bg-[#141414] border border-[#303030] text-sm text-white placeholder-[#A3A3A3] focus:outline-none focus:border-[#FFD600] transition-colors"
              />

              {searchResults.length > 0 && (
                <div className="absolute left-0 right-0 mt-2 bg-[#141414] border border-[#303030] rounded-lg shadow-2xl overflow-hidden z-40">
                  {searchResults.map((res, idx) => (
                    <button
                      key={`${res.route}-${idx}`}
                      type="button"
                      onClick={() => {
                        navigate(res.route);
                        setSearchTerm('');
                      }}
                      className="w-full text-left px-4 py-2.5 hover:bg-[#1E1E1E] border-b border-[#303030] last:border-b-0 flex items-center justify-between gap-3"
                    >
                      <span className="text-sm text-white truncate">{res.label}</span>
                      <span className="text-xs text-[#A3A3A3] shrink-0">{res.meta}</span>
                    </button>
                  ))}
                </div>
              )}
            </form>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {/* Notification Bell */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setShowNotifPanel((s) => !s);
                  markAllNotificationsRead();
                }}
                aria-label="Toggle activity notifications"
                className="relative h-10 w-10 rounded-lg border border-[#303030] bg-[#141414] flex items-center justify-center text-[#A3A3A3] hover:text-[#FFD600] hover:border-[#FFD600] transition-colors"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#FFD600] text-[#080808] text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {unreadCount}
                  </span>
                )}
              </button>

              {showNotifPanel && (
                <div className="absolute right-0 mt-2 w-80 bg-[#141414] border border-[#303030] rounded-xl shadow-2xl overflow-hidden z-40">
                  <div className="px-4 py-3 border-b border-[#303030] flex items-center justify-between">
                    <span className="text-sm font-semibold text-white">Knowledge Base Activity</span>
                    <button
                      type="button"
                      onClick={() => setShowNotifPanel(false)}
                      aria-label="Close notifications"
                      className="text-xs text-[#A3A3A3] hover:text-white"
                    >
                      Close
                    </button>
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-[#303030]">
                    {notifications.map((n) => (
                      <div key={n.id} className="px-4 py-3 text-xs space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-white">{n.title}</span>
                          <span className="text-[#A3A3A3] shrink-0">{formatDateTime(n.timestamp)}</span>
                        </div>
                        <p className="text-[#A3A3A3] leading-relaxed">{n.detail}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* User Auth Profile */}
            {firebaseUser ? (
              <div className="flex items-center gap-2">
                <div className="hidden sm:block text-right">
                  <div className="text-xs font-semibold text-white truncate max-w-[140px]">
                    {userProfile?.displayName || firebaseUser.displayName || 'Signed In'}
                  </div>
                  <div className="text-[11px] text-[#FFD600] capitalize">
                    {userProfile?.role || 'user'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void signOutUser()}
                  aria-label="Sign out"
                  className="h-10 px-3 rounded-lg border border-[#303030] bg-[#141414] text-xs font-medium text-white hover:border-[#FFD600] hover:text-[#FFD600] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span className="hidden md:inline">Sign Out</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => void signInWithGoogle()}
                className="h-10 px-4 rounded-lg bg-[#FFD600] text-[#080808] text-xs font-semibold hover:bg-[#FFEA00] transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Sign In</span>
              </button>
            )}
          </div>
        </header>

        {/* Global Error / Toast Notices */}
        {errorBanner && (
          <div
            role="alert"
            className="mx-4 lg:mx-6 mt-4 px-4 py-3 rounded-lg bg-[#EF4444]/15 border border-[#EF4444]/50 text-sm text-white flex items-center justify-between gap-4"
          >
            <span>{errorBanner}</span>
            <button
              type="button"
              onClick={clearError}
              className="text-xs font-semibold text-[#EF4444] hover:underline shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        {toastMessage && (
          <div
            role="status"
            className="fixed bottom-5 right-5 z-50 px-4 py-3 rounded-lg bg-[#141414] border border-[#FFD600] text-sm text-white shadow-xl flex items-center gap-3"
          >
            <span className="text-[#FFD600] font-semibold">Saved</span>
            <span className="text-[#A3A3A3]">·</span>
            <span>{toastMessage}</span>
            <button
              type="button"
              onClick={clearToast}
              aria-label="Dismiss notification"
              className="text-[#A3A3A3] hover:text-white ml-2"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        <main className="flex-1 p-4 lg:p-6 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
};
