import { useEffect, useState } from 'react';
import {
  ArrowRight,
  BadgeCheck,
  Calendar,
  ClipboardCheck,
  Compass,
  MapPin,
  Search,
  Star,
} from 'lucide-react';
import { api } from '../api/client';
import type {
  AppConfig,
  CalendarObservance,
  ChecklistTemplate,
  CommunityEvent,
  Course,
  Practitioner,
  RitualService,
  UserProfile,
} from '../types/rituals';
import { EditorialImage } from './BrandMark';

interface HomeViewProps {
  user: UserProfile;
  config: AppConfig;
  recentlyViewedIds: string[];
  onSearchSubmit: (query: string) => void;
  onNavigateTab: (tab: 'discover' | 'events' | 'learning' | 'materials' | 'calendar') => void;
  onOpenPractitioner: (practitionerId: string) => void;
  onBookService: (service: RitualService) => void;
  onOpenEvent: (eventId: string) => void;
  onOpenCourse: (courseId: string) => void;
  onOpenChecklist: (checklistId: string) => void;
}

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good Morning';
  if (hour < 17) return 'Good Afternoon';
  return 'Good Evening';
}

export function HomeView({
  user,
  config,
  recentlyViewedIds,
  onSearchSubmit,
  onNavigateTab,
  onOpenPractitioner,
  onBookService,
  onOpenEvent,
  onOpenCourse,
  onOpenChecklist,
}: HomeViewProps) {
  const [exploreAll, setExploreAll] = useState(false);
  const [searchInput, setSearchInput] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [data, setData] = useState<{
    personalisedFor: string[];
    categories: AppConfig['categories'];
    recommendedPractitioners: Practitioner[];
    popularServices: RitualService[];
    upcomingEvents: CommunityEvent[];
    learningCourses: Course[];
    checklists: ChecklistTemplate[];
    upcomingObservances: CalendarObservance[];
    popularInLocation: Practitioner[];
  } | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    api
      .getHome(exploreAll)
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load home feed.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [exploreAll, user.selectedReligions.join(','), user.city]);

  const activeCommunityNames =
    !exploreAll &&
    user.selectedReligions.length > 0 &&
    !user.selectedReligions.includes('undisclosed')
      ? config.religions
          .filter((r) => user.selectedReligions.includes(r.id))
          .map((r) => r.name)
          .join(' · ')
      : 'All Traditions & Communities';

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    onSearchSubmit(searchInput.trim());
  };

  if (loading && !data) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-44 rounded-3xl bg-[#E9DCC5]/40" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="h-48 rounded-2xl bg-[#E9DCC5]/30" />
          <div className="h-48 rounded-2xl bg-[#E9DCC5]/30" />
          <div className="h-48 rounded-2xl bg-[#E9DCC5]/30" />
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="p-6 rounded-2xl bg-white border border-[#E9DCC5] text-center">
        <p className="text-sm text-[#A9563F] font-medium mb-3">
          {error || 'Could not load your home feed.'}
        </p>
        <button
          type="button"
          onClick={() => setExploreAll((v) => !v)}
          className="min-h-[44px] px-5 rounded-xl bg-[#A9563F] text-white text-sm font-medium"
        >
          Retry
        </button>
      </div>
    );
  }

  const recentlyViewed = data.recommendedPractitioners.filter((p) =>
    recentlyViewedIds.includes(p.id)
  );

  return (
    <div className="space-y-10">
      {/* 1. HERO GREETING + SEARCH + COMMUNITY SWITCH */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 bg-white border border-[#E9DCC5] rounded-3xl p-6 sm:p-8 flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#77746F] mb-3">
              <span className="inline-flex items-center gap-1.5 font-medium text-[#292A28]">
                <MapPin className="w-3.5 h-3.5 text-[#A9563F]" />
                {user.city || 'India'}
              </span>
              <span>{activeCommunityNames}</span>
            </div>

            <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#292A28] leading-tight mb-2 [text-wrap:balance]">
              {getGreeting()}, {user.name.split(' ')[0]}
            </h1>
            <p className="text-[15px] text-[#77746F] mb-6 max-w-xl">
              Your Traditions. Your Beliefs. Your Moments. Find verified practitioners, serene gatherings, and thoughtful preparation checklists.
            </p>

            {/* Search Bar */}
            <form onSubmit={handleSearch} className="flex gap-2 mb-5">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#77746F] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Search practitioners, services, events..."
                  className="w-full min-h-[48px] pl-11 pr-4 rounded-xl border border-[#E9DCC5] bg-[#FAF9F6] text-[15px] text-[#292A28] placeholder:text-[#77746F] focus:bg-white"
                />
              </div>
              <button
                type="submit"
                className="min-h-[48px] px-5 rounded-xl bg-[#A9563F] text-white text-sm font-semibold hover:bg-[#934833] transition-colors whitespace-nowrap"
              >
                Search
              </button>
            </form>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#E9DCC5]">
            <div className="flex items-center gap-1 p-1 bg-[#FAF9F6] border border-[#E9DCC5] rounded-xl">
              <button
                type="button"
                onClick={() => setExploreAll(false)}
                className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  !exploreAll
                    ? 'bg-white text-[#292A28] shadow-xs'
                    : 'text-[#77746F] hover:text-[#292A28]'
                }`}
              >
                My Communities
              </button>
              <button
                type="button"
                onClick={() => setExploreAll(true)}
                className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  exploreAll
                    ? 'bg-[#292A28] text-white'
                    : 'text-[#77746F] hover:text-[#292A28]'
                }`}
              >
                Explore All Communities
              </button>
            </div>

            <button
              type="button"
              onClick={() => onNavigateTab('calendar')}
              className="min-h-[40px] px-3 text-xs font-semibold text-[#A9563F] hover:underline inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Calendar className="w-3.5 h-3.5" />
              Religious Calendar & Family Planner
            </button>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-3xl overflow-hidden border border-[#E9DCC5] relative min-h-[220px]">
          <EditorialImage
            imageKey="courtyard"
            alt="Serene courtyard setting for community moments"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#292A28]/80 via-[#292A28]/25 to-transparent flex flex-col justify-end p-6">
            <p className="text-xs text-[#E9DCC5] mb-1">
              Upcoming Highlight · {data.upcomingObservances[0]?.date || 'This Month'}
            </p>
            <p className="font-display text-2xl text-white font-semibold leading-snug">
              {data.upcomingObservances[0]?.title || 'Community Gatherings & Household Blessings'}
            </p>
            <button
              type="button"
              onClick={() => onNavigateTab('materials')}
              className="mt-3 self-start min-h-[40px] px-4 py-2 rounded-xl bg-white/95 text-[#292A28] text-xs font-semibold hover:bg-white transition-colors inline-flex items-center gap-1.5"
            >
              <ClipboardCheck className="w-3.5 h-3.5 text-[#A9563F]" />
              Open Preparation Checklists
            </button>
          </div>
        </div>
      </section>

      {/* 2. QUICK CATEGORIES */}
      <section>
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display text-2xl font-semibold text-[#292A28]">
            Browse by Purpose
          </h2>
          <button
            type="button"
            onClick={() => onNavigateTab('discover')}
            className="text-sm font-medium text-[#A9563F] hover:underline inline-flex items-center gap-1 min-h-[44px]"
          >
            All Categories <ArrowRight className="w-4 h-4" />
          </button>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
          {data.categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => {
                if (cat.group === 'events') onNavigateTab('events');
                else if (cat.group === 'learning') onNavigateTab('learning');
                else if (cat.group === 'materials') onNavigateTab('materials');
                else onNavigateTab('discover');
              }}
              className="min-h-[68px] p-3.5 rounded-2xl bg-white border border-[#E9DCC5] hover:border-[#A9563F] text-left transition-colors flex flex-col justify-between"
            >
              <Compass className="w-4 h-4 text-[#A9563F]" />
              <span className="text-xs font-semibold text-[#292A28] leading-snug mt-2">
                {cat.name}
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* 3. RECOMMENDED PRACTITIONERS */}
      <section>
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#292A28]">
              Recommended Practitioners
            </h2>
            <p className="text-xs text-[#77746F]">
              Verified scholars, clergy, and community guides
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('discover')}
            className="text-sm font-medium text-[#A9563F] hover:underline inline-flex items-center gap-1 min-h-[44px]"
          >
            View All <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {data.recommendedPractitioners.slice(0, 6).map((prac) => (
            <div
              key={prac.id}
              className="bg-white border border-[#E9DCC5] rounded-2xl p-5 flex flex-col justify-between hover:border-[#C58B46] transition-colors"
            >
              <div>
                <div className="flex items-start gap-4">
                  <EditorialImage
                    imageKey={prac.imageKey}
                    alt={prac.name}
                    className="w-16 h-16 rounded-2xl object-cover shrink-0 border border-[#E9DCC5]"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <h3 className="text-base font-semibold text-[#292A28] truncate">
                        {prac.name}
                      </h3>
                      {prac.verified && (
                        <BadgeCheck
                          className="w-4 h-4 text-[#81917A] shrink-0"
                          aria-label="Verified Practitioner"
                        />
                      )}
                    </div>
                    <p className="text-xs text-[#77746F] truncate mt-0.5">
                      {prac.title}
                    </p>
                    <div className="flex items-center gap-2 text-xs text-[#77746F] mt-2 tabular-nums">
                      <span className="inline-flex items-center gap-1 text-[#292A28] font-semibold">
                        <Star className="w-3.5 h-3.5 fill-[#C58B46] text-[#C58B46]" />
                        {prac.rating.toFixed(1)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{prac.experienceYears} yrs exp</span>
                      <span aria-hidden="true">·</span>
                      <span>{prac.city}</span>
                    </div>
                  </div>
                </div>

                <p className="text-xs text-[#77746F] mt-3.5 line-clamp-2 leading-relaxed">
                  {prac.bio}
                </p>
              </div>

              <div className="flex items-center justify-between pt-4 mt-4 border-t border-[#E9DCC5]/70">
                <span className="text-sm font-semibold text-[#292A28] tabular-nums">
                  From ₹{prac.startingPrice.toLocaleString('en-IN')}
                </span>
                <button
                  type="button"
                  onClick={() => onOpenPractitioner(prac.id)}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-[#FAF9F6] border border-[#E9DCC5] text-xs font-semibold text-[#292A28] hover:bg-[#A9563F] hover:text-white hover:border-[#A9563F] transition-colors"
                >
                  View Profile
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 4. POPULAR SERVICES & PREPARATION CHECKLISTS */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-2xl font-semibold text-[#292A28]">
              Popular Services
            </h2>
            <button
              type="button"
              onClick={() => onNavigateTab('discover')}
              className="text-sm font-medium text-[#A9563F] hover:underline min-h-[44px]"
            >
              Browse All
            </button>
          </div>
          <div className="space-y-3">
            {data.popularServices.slice(0, 4).map((srv) => (
              <div
                key={srv.id}
                className="bg-white border border-[#E9DCC5] rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="min-w-0">
                  <div className="text-xs text-[#77746F] mb-1">
                    {srv.religionName} · {srv.traditionName} · {srv.durationMinutes} mins
                  </div>
                  <h3 className="text-base font-semibold text-[#292A28]">
                    {srv.title}
                  </h3>
                  <p className="text-xs text-[#77746F] mt-1 line-clamp-1">
                    With {srv.practitionerName}
                  </p>
                </div>
                <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
                  <span className="text-base font-semibold text-[#292A28] tabular-nums">
                    ₹{srv.basePrice.toLocaleString('en-IN')}
                  </span>
                  <button
                    type="button"
                    onClick={() => onBookService(srv)}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-[#A9563F] text-white text-xs font-semibold hover:bg-[#934833] transition-colors whitespace-nowrap"
                  >
                    Book Now
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Recommended Materials & Upcoming Dates */}
        <div className="lg:col-span-5 space-y-6">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-2xl font-semibold text-[#292A28]">
                Preparation Checklists
              </h2>
              <button
                type="button"
                onClick={() => onNavigateTab('materials')}
                className="text-sm font-medium text-[#A9563F] hover:underline min-h-[44px]"
              >
                All Lists
              </button>
            </div>
            <div className="space-y-3">
              {data.checklists.slice(0, 2).map((chk) => (
                <button
                  key={chk.id}
                  type="button"
                  onClick={() => onOpenChecklist(chk.id)}
                  className="w-full text-left bg-white border border-[#E9DCC5] hover:border-[#A9563F] rounded-2xl p-4 transition-colors"
                >
                  <p className="text-xs text-[#77746F]">
                    {chk.religionName} · {chk.moduleLabel}
                  </p>
                  <p className="text-sm font-semibold text-[#292A28] mt-1">
                    {chk.title}
                  </p>
                  <p className="text-xs text-[#A9563F] font-medium mt-2 tabular-nums">
                    {chk.items.length} preparation items →
                  </p>
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-display text-2xl font-semibold text-[#292A28]">
                Important Dates
              </h2>
              <button
                type="button"
                onClick={() => onNavigateTab('calendar')}
                className="text-sm font-medium text-[#A9563F] hover:underline min-h-[44px]"
              >
                Full Calendar
              </button>
            </div>
            <div className="bg-white border border-[#E9DCC5] rounded-2xl divide-y divide-[#E9DCC5]">
              {data.upcomingObservances.slice(0, 3).map((obs) => (
                <div key={obs.id} className="p-4">
                  <div className="flex items-center justify-between text-xs text-[#77746F] tabular-nums">
                    <span>{obs.religionName}</span>
                    <span>{obs.date}</span>
                  </div>
                  <p className="text-sm font-semibold text-[#292A28] mt-1">
                    {obs.title}
                  </p>
                  <p className="text-xs text-[#77746F] mt-0.5 line-clamp-1">
                    {obs.calendarSystem} · {obs.region}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 5. UPCOMING EVENTS & LEARNING */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div>
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-2xl font-semibold text-[#292A28]">
              Upcoming Community Events
            </h2>
            <button
              type="button"
              onClick={() => onNavigateTab('events')}
              className="text-sm font-medium text-[#A9563F] hover:underline min-h-[44px]"
            >
              All Events
            </button>
          </div>
          <div className="space-y-3">
            {data.upcomingEvents.slice(0, 2).map((evt) => (
              <button
                key={evt.id}
                type="button"
                onClick={() => onOpenEvent(evt.id)}
                className="w-full text-left bg-white border border-[#E9DCC5] hover:border-[#A9563F] rounded-2xl p-4 flex gap-4 transition-colors"
              >
                <EditorialImage
                  imageKey={evt.imageKey}
                  alt={evt.title}
                  className="w-24 h-24 rounded-xl object-cover shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-xs text-[#77746F] tabular-nums">
                    {evt.date} · {evt.startTime} · {evt.city}
                  </p>
                  <h3 className="text-sm font-semibold text-[#292A28] mt-1 line-clamp-2">
                    {evt.title}
                  </h3>
                  <p className="text-xs text-[#77746F] mt-1">
                    {evt.religionName} · {evt.mode}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-2xl font-semibold text-[#292A28]">
              Learning & Courses
            </h2>
            <button
              type="button"
              onClick={() => onNavigateTab('learning')}
              className="text-sm font-medium text-[#A9563F] hover:underline min-h-[44px]"
            >
              All Courses
            </button>
          </div>
          <div className="space-y-3">
            {data.learningCourses.slice(0, 2).map((crs) => (
              <button
                key={crs.id}
                type="button"
                onClick={() => onOpenCourse(crs.id)}
                className="w-full text-left bg-white border border-[#E9DCC5] hover:border-[#A9563F] rounded-2xl p-4 flex gap-4 transition-colors"
              >
                <EditorialImage
                  imageKey={crs.imageKey}
                  alt={crs.title}
                  className="w-24 h-24 rounded-xl object-cover shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-xs text-[#77746F]">
                    {crs.religionName} · {crs.format.replace('_', '-')} · {crs.level}
                  </p>
                  <h3 className="text-sm font-semibold text-[#292A28] mt-1 line-clamp-2">
                    {crs.title}
                  </h3>
                  <p className="text-xs text-[#292A28] font-semibold mt-1.5 tabular-nums">
                    {crs.price === 0 ? 'Free Programme' : `₹${crs.price.toLocaleString('en-IN')}`} · {crs.durationLabel}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* 6. RECENTLY VIEWED & POPULAR IN LOCATION */}
      {(recentlyViewed.length > 0 || data.popularInLocation.length > 0) && (
        <section className="pt-4 border-t border-[#E9DCC5]">
          <h2 className="font-display text-2xl font-semibold text-[#292A28] mb-4">
            {recentlyViewed.length > 0
              ? 'Recently Viewed & Nearby'
              : `Popular in ${user.city || 'Your Area'}`}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {(recentlyViewed.length > 0 ? recentlyViewed : data.popularInLocation)
              .slice(0, 3)
              .map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onOpenPractitioner(p.id)}
                  className="text-left bg-white border border-[#E9DCC5] hover:border-[#A9563F] rounded-2xl p-4 flex items-center gap-3.5 transition-colors"
                >
                  <EditorialImage
                    imageKey={p.imageKey}
                    alt={p.name}
                    className="w-12 h-12 rounded-xl object-cover shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#292A28] truncate">
                      {p.name}
                    </p>
                    <p className="text-xs text-[#77746F] truncate">
                      {p.city} · {p.rating.toFixed(1)} ★
                    </p>
                  </div>
                </button>
              ))}
          </div>
        </section>
      )}
    </div>
  );
}
