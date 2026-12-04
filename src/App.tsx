import { useEffect, useState } from 'react';
import {
  Bell,
  BookOpen,
  Calendar,
  CalendarDays,
  ClipboardCheck,
  Compass,
  Home,
  IndianRupee,
  LayoutDashboard,
  MessageSquare,
  Search,
  User,
  X,
} from 'lucide-react';
import { api, setStoredUserId } from './api/client';
import { signOutFirebase } from './firebase';
import { BookingWizardModal } from './components/BookingWizardModal';
import { BrandMark } from './components/BrandMark';
import { ChatDrawer } from './components/ChatDrawer';
import { ChecklistsAndCalendarView } from './components/ChecklistsAndCalendarView';
import { DiscoverView } from './components/DiscoverView';
import { EventsView } from './components/EventsView';
import { HomeView } from './components/HomeView';
import { LearningView } from './components/LearningView';
import { OnboardingFlow } from './components/OnboardingFlow';
import { PractitionerDashboardView } from './components/PractitionerDashboardView';
import { PractitionerProfileSheet } from './components/PractitionerProfileSheet';
import { ProfileView } from './components/ProfileView';
import type {
  AppConfig,
  AppNotification,
  Practitioner,
  RitualService,
  UserProfile,
} from './types/rituals';

type ActiveTab =
  | 'home'
  | 'discover'
  | 'events'
  | 'learning'
  | 'materials'
  | 'calendar'
  | 'profile'
  | 'prac_dashboard'
  | 'prac_bookings'
  | 'prac_calendar'
  | 'prac_earnings';

const AUTH_DONE_KEY = 'my_rituals_auth_done';

function isAuthDone(): boolean {
  try {
    return localStorage.getItem(AUTH_DONE_KEY) === 'true';
  } catch {
    return false;
  }
}

function markAuthDone(done: boolean): void {
  try {
    if (done) localStorage.setItem(AUTH_DONE_KEY, 'true');
    else localStorage.removeItem(AUTH_DONE_KEY);
  } catch {
    // ignore storage errors
  }
}

export default function App() {
  const [config, setConfig] = useState<AppConfig | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [showOnboarding, setShowOnboarding] = useState(() => !isAuthDone());
  const [activeTab, setActiveTab] = useState<ActiveTab>('home');
  const [discoverQuery, setDiscoverQuery] = useState('');

  // Overlays & modals
  const [practitionerId, setPractitionerId] = useState<string | null>(null);
  const [bookingService, setBookingService] = useState<RitualService | null>(null);
  const [recentlyViewedIds, setRecentlyViewedIds] = useState<string[]>([]);
  const [initialEventId, setInitialEventId] = useState<string | null>(null);
  const [initialCourseId, setInitialCourseId] = useState<string | null>(null);
  const [initialChecklistId, setInitialChecklistId] = useState<string | null>(null);

  const [showChat, setShowChat] = useState(false);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);

  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [showNotifs, setShowNotifs] = useState(false);

  const loadBootstrap = async () => {
    setLoading(true);
    setError('');
    try {
      const [cfgRes, userRes, notRes] = await Promise.all([
        api.getConfig(),
        api.getMe(),
        api.getNotifications(),
      ]);
      setConfig(cfgRes.config);
      setUser(userRes.user);
      setNotifications(notRes.notifications);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to start MY RITUALS.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBootstrap();
  }, []);

  // Sync default tab when role switches
  useEffect(() => {
    if (!user) return;
    if (user.activeRole === 'practitioner' && !activeTab.startsWith('prac_') && activeTab !== 'profile') {
      setActiveTab('prac_dashboard');
    } else if (user.activeRole === 'organiser' && activeTab !== 'events' && activeTab !== 'profile') {
      setActiveTab('events');
    } else if (user.activeRole === 'instructor' && activeTab !== 'learning' && activeTab !== 'profile') {
      setActiveTab('learning');
    } else if (user.activeRole === 'customer' && activeTab.startsWith('prac_')) {
      setActiveTab('home');
    }
  }, [user?.activeRole]);

  const handleOpenPractitioner = (id: string) => {
    setPractitionerId(id);
    setRecentlyViewedIds((prev) => [id, ...prev.filter((x) => x !== id)].slice(0, 6));
  };

  const handleStartChat = async (prac: Practitioner) => {
    const res = await api.startConversation({
      practitionerId: prac.id,
      subject: `Consultation with ${prac.name}`,
    });
    setPractitionerId(null);
    setActiveConversationId(res.conversation.id);
    setShowChat(true);
  };

  const refreshNotifications = () => {
    api.getNotifications().then((res) => setNotifications(res.notifications));
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FAF9F6] flex flex-col items-center justify-center p-6 text-center">
        <BrandMark className="w-12 h-12 mb-4" />
        <h1 className="font-display text-3xl font-semibold text-[#292A28]">
          MY RITUALS
        </h1>
        <p className="text-xs text-[#77746F] mt-1">
          Your Traditions. Your Beliefs. Your Moments.
        </p>
      </div>
    );
  }

  if (error || !config || !user) {
    return (
      <div className="min-h-screen bg-[#FAF9F6] flex flex-col items-center justify-center p-6 text-center">
        <p className="text-sm text-[#A9563F] font-medium mb-3">
          {error || 'Unable to connect to MY RITUALS backend.'}
        </p>
        <button
          type="button"
          onClick={loadBootstrap}
          className="min-h-[44px] px-5 rounded-xl bg-[#A9563F] text-white text-sm font-semibold"
        >
          Retry
        </button>
      </div>
    );
  }

  if (showOnboarding) {
    return (
      <OnboardingFlow
        config={config}
        onComplete={(newUser) => {
          setUser(newUser);
          markAuthDone(true);
          setShowOnboarding(false);
          setActiveTab('home');
          refreshNotifications();
        }}
        onQuickDemoLogin={() => {
          setStoredUserId('user_demo_1');
          api.getMe().then((res) => {
            setUser(res.user);
            markAuthDone(true);
            setShowOnboarding(false);
            setActiveTab('home');
            refreshNotifications();
          });
        }}
      />
    );
  }

  const activeLang = config.languages.find((l) => l.code === user.preferredLanguage);
  const isRtl = Boolean(activeLang?.rtl);
  const unreadNotifs = notifications.filter((n) => !n.read).length;

  // Dynamic role-based navigation items (5 tabs max for thumb ergonomics)
  const navItems: { id: ActiveTab; label: string; icon: typeof Home }[] =
    user.activeRole === 'practitioner'
      ? [
          { id: 'prac_dashboard', label: 'Dashboard', icon: LayoutDashboard },
          { id: 'prac_bookings', label: 'Bookings', icon: ClipboardCheck },
          { id: 'prac_calendar', label: 'Calendar', icon: Calendar },
          { id: 'prac_earnings', label: 'Earnings', icon: IndianRupee },
          { id: 'profile', label: 'Profile', icon: User },
        ]
      : [
          { id: 'home', label: 'Home', icon: Home },
          { id: 'discover', label: 'Discover', icon: Search },
          { id: 'events', label: 'Events', icon: CalendarDays },
          { id: 'learning', label: 'Learning', icon: BookOpen },
          { id: 'profile', label: 'Profile', icon: User },
        ];

  return (
    <div
      dir={isRtl ? 'rtl' : 'ltr'}
      className="min-h-screen bg-[#FAF9F6] text-[#292A28] flex flex-col pb-20 lg:pb-10"
    >
      {/* Top Bar — Clean 3-Zone Contract on Desktop, Compact 54px App Bar on Mobile */}
      <header className="sticky top-0 z-30 h-14 lg:h-16 bg-white/95 backdrop-blur-md border-b border-[#E9DCC5]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-full flex items-center justify-between gap-8">
          {/* Zone 1: Brand Mark */}
          <button
            type="button"
            onClick={() =>
              setActiveTab(user.activeRole === 'practitioner' ? 'prac_dashboard' : 'home')
            }
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0"
          >
            <BrandMark className="w-8 h-8" />
            <span className="font-display text-xl font-semibold tracking-tight text-[#292A28]">
              MY RITUALS
            </span>
          </button>

          {/* Zone 2: Desktop Single-Line Navigation */}
          <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-[#77746F]">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`py-1 whitespace-nowrap shrink-0 transition-colors border-b-2 ${
                    active
                      ? 'text-[#292A28] font-semibold border-[#A9563F]'
                      : 'border-transparent hover:text-[#292A28]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
            {user.activeRole === 'customer' && (
              <>
                <button
                  type="button"
                  onClick={() => setActiveTab('materials')}
                  className={`py-1 whitespace-nowrap shrink-0 transition-colors border-b-2 ${
                    activeTab === 'materials'
                      ? 'text-[#292A28] font-semibold border-[#A9563F]'
                      : 'border-transparent hover:text-[#292A28]'
                  }`}
                >
                  Checklists
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('calendar')}
                  className={`py-1 whitespace-nowrap shrink-0 transition-colors border-b-2 ${
                    activeTab === 'calendar'
                      ? 'text-[#292A28] font-semibold border-[#A9563F]'
                      : 'border-transparent hover:text-[#292A28]'
                  }`}
                >
                  Calendar
                </button>
              </>
            )}
          </nav>

          {/* Zone 3: Single Contextual Utility / Action Cluster */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setShowChat(true)}
              aria-label="Open messages"
              className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-[#292A28] hover:bg-[#FAF9F6]"
            >
              <MessageSquare className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => setShowNotifs(true)}
              aria-label="Open notifications"
              className="relative min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-[#292A28] hover:bg-[#FAF9F6]"
            >
              <Bell className="w-5 h-5" />
              {unreadNotifs > 0 && (
                <span className="absolute top-2 right-2 w-4 h-4 rounded-full bg-[#A9563F] text-white text-[10px] font-semibold flex items-center justify-center tabular-nums">
                  {unreadNotifs}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {activeTab === 'home' && (
          <HomeView
            user={user}
            config={config}
            recentlyViewedIds={recentlyViewedIds}
            onSearchSubmit={(q) => {
              setDiscoverQuery(q);
              setActiveTab('discover');
            }}
            onNavigateTab={(tab) => setActiveTab(tab)}
            onOpenPractitioner={handleOpenPractitioner}
            onBookService={(srv) => setBookingService(srv)}
            onOpenEvent={(id) => {
              setInitialEventId(id);
              setActiveTab('events');
            }}
            onOpenCourse={(id) => {
              setInitialCourseId(id);
              setActiveTab('learning');
            }}
            onOpenChecklist={(id) => {
              setInitialChecklistId(id);
              setActiveTab('materials');
            }}
          />
        )}

        {activeTab === 'discover' && (
          <DiscoverView
            config={config}
            initialQuery={discoverQuery}
            onOpenPractitioner={handleOpenPractitioner}
            onBookService={(srv) => setBookingService(srv)}
            onOpenEvent={(id) => {
              setInitialEventId(id);
              setActiveTab('events');
            }}
            onOpenCourse={(id) => {
              setInitialCourseId(id);
              setActiveTab('learning');
            }}
          />
        )}

        {activeTab === 'events' && (
          <EventsView
            config={config}
            user={user}
            initialEventId={initialEventId}
            onClearInitialEvent={() => setInitialEventId(null)}
          />
        )}

        {activeTab === 'learning' && (
          <LearningView
            config={config}
            user={user}
            initialCourseId={initialCourseId}
            onClearInitialCourse={() => setInitialCourseId(null)}
          />
        )}

        {(activeTab === 'materials' || activeTab === 'calendar') && (
          <ChecklistsAndCalendarView
            mode={activeTab}
            config={config}
            user={user}
            initialChecklistId={initialChecklistId}
            onUserUpdated={setUser}
          />
        )}

        {activeTab === 'profile' && (
          <ProfileView
            user={user}
            config={config}
            onUserUpdated={setUser}
            onOpenPractitioner={handleOpenPractitioner}
            onStartOnboarding={() => {
              signOutFirebase();
              markAuthDone(false);
              setShowOnboarding(true);
            }}
          />
        )}

        {activeTab === 'prac_dashboard' && (
          <PractitionerDashboardView section="dashboard" config={config} />
        )}
        {activeTab === 'prac_bookings' && (
          <PractitionerDashboardView section="bookings" config={config} />
        )}
        {activeTab === 'prac_calendar' && (
          <PractitionerDashboardView section="calendar" config={config} />
        )}
        {activeTab === 'prac_earnings' && (
          <PractitionerDashboardView section="earnings" config={config} />
        )}
      </main>

      {/* Fixed Bottom Thumb Navigation on Mobile / Tablet */}
      <nav
        aria-label="Primary Mobile Navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-white/95 backdrop-blur-md border-t border-[#E9DCC5] grid grid-cols-5 items-center"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`h-full flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors ${
                active ? 'text-[#A9563F] font-semibold' : 'text-[#77746F]'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="truncate max-w-[64px]">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Practitioner Profile Sheet */}
      {practitionerId && (
        <PractitionerProfileSheet
          practitionerId={practitionerId}
          user={user}
          onClose={() => setPractitionerId(null)}
          onBookService={(srv) => {
            setPractitionerId(null);
            setBookingService(srv);
          }}
          onStartChat={handleStartChat}
          onUserUpdated={setUser}
        />
      )}

      {/* Service Booking & Payment Wizard */}
      {bookingService && (
        <BookingWizardModal
          service={bookingService}
          user={user}
          onClose={() => setBookingService(null)}
          onBookingCompleted={() => {
            refreshNotifications();
          }}
        />
      )}

      {/* 1-to-1 Messages Drawer */}
      {showChat && (
        <ChatDrawer
          user={user}
          initialConversationId={activeConversationId}
          onClose={() => setShowChat(false)}
        />
      )}

      {/* Notifications Drawer */}
      {showNotifs && (
        <div
          className="fixed inset-0 z-50 bg-[#292A28]/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Notifications"
        >
          <div className="bg-[#FAF9F6] w-full max-w-md max-h-[80vh] rounded-t-3xl sm:rounded-3xl border border-[#E9DCC5] flex flex-col overflow-hidden">
            <div className="px-5 py-3.5 bg-white border-b border-[#E9DCC5] flex items-center justify-between">
              <span className="text-sm font-semibold text-[#292A28]">
                Notifications ({unreadNotifs} unread)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    await api.markNotificationsRead();
                    refreshNotifications();
                  }}
                  className="text-xs font-semibold text-[#A9563F] hover:underline"
                >
                  Mark all read
                </button>
                <button
                  type="button"
                  onClick={() => setShowNotifs(false)}
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
              {notifications.length === 0 ? (
                <p className="text-xs text-[#77746F] text-center py-6">
                  You are all caught up.
                </p>
              ) : (
                notifications.map((n) => (
                  <div
                    key={n.id}
                    className={`p-3.5 rounded-2xl border text-xs ${
                      n.read
                        ? 'bg-white border-[#E9DCC5]'
                        : 'bg-white border-[#A9563F]/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#292A28]">{n.title}</span>
                      {!n.read && (
                        <span className="text-[10px] font-semibold text-[#A9563F]">
                          New
                        </span>
                      )}
                    </div>
                    <p className="text-[#77746F] mt-1 leading-relaxed">{n.body}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
