import { useEffect, useState } from 'react';
import {
  BadgeCheck,
  Search,
  SlidersHorizontal,
  Star,
  X,
} from 'lucide-react';
import { api } from '../api/client';
import type {
  AppConfig,
  CommunityEvent,
  Course,
  Practitioner,
  RitualService,
} from '../types/rituals';
import { EditorialImage } from './BrandMark';

interface DiscoverViewProps {
  config: AppConfig;
  initialQuery?: string;
  onOpenPractitioner: (id: string) => void;
  onBookService: (service: RitualService) => void;
  onOpenEvent: (id: string) => void;
  onOpenCourse: (id: string) => void;
}

export function DiscoverView({
  config,
  initialQuery = '',
  onOpenPractitioner,
  onBookService,
  onOpenEvent,
  onOpenCourse,
}: DiscoverViewProps) {
  const [query, setQuery] = useState(initialQuery);
  const [religion, setReligion] = useState('all');
  const [tradition, setTradition] = useState('all');
  const [city, setCity] = useState('all');
  const [language, setLanguage] = useState('all');
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [maxPrice, setMaxPrice] = useState(5000);
  const [sort, setSort] = useState('recommended');
  const [showFilters, setShowFilters] = useState(false);
  const [activeSegment, setActiveSegment] = useState<
    'practitioners' | 'services' | 'events' | 'courses'
  >('practitioners');

  const [loading, setLoading] = useState(true);
  const [results, setResults] = useState<{
    practitioners: Practitioner[];
    services: RitualService[];
    events: CommunityEvent[];
    courses: Course[];
  }>({ practitioners: [], services: [], events: [], courses: [] });

  useEffect(() => {
    setQuery(initialQuery);
  }, [initialQuery]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .discover({
        q: query,
        religion,
        tradition,
        city,
        language,
        verified: verifiedOnly,
        maxPrice,
        sort,
      })
      .then((res) => {
        if (active) setResults(res);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [query, religion, tradition, city, language, verifiedOnly, maxPrice, sort]);

  const selectedReligionObj = config.religions.find((r) => r.id === religion);
  const traditions = selectedReligionObj?.traditions || [];

  const resetFilters = () => {
    setQuery('');
    setReligion('all');
    setTradition('all');
    setCity('all');
    setLanguage('all');
    setVerifiedOnly(false);
    setMaxPrice(5000);
    setSort('recommended');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#292A28]">
            Discover Across Communities
          </h1>
          <p className="text-sm text-[#77746F] mt-1">
            Explore verified practitioners, household services, gatherings, and learning programmes across all traditions.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowFilters((v) => !v)}
          className="min-h-[44px] px-4 rounded-xl bg-white border border-[#E9DCC5] text-sm font-medium text-[#292A28] inline-flex items-center gap-2 self-start sm:self-auto hover:border-[#A9563F]"
        >
          <SlidersHorizontal className="w-4 h-4 text-[#A9563F]" />
          <span>{showFilters ? 'Hide Filters' : 'Filters & Sort'}</span>
        </button>
      </div>

      {/* Search & Segmented Category Tabs */}
      <div className="bg-white border border-[#E9DCC5] rounded-2xl p-4 space-y-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#77746F] absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by practitioner, service, religion, tradition, or city..."
              className="w-full min-h-[46px] pl-11 pr-4 rounded-xl border border-[#E9DCC5] bg-[#FAF9F6] text-sm text-[#292A28] focus:bg-white"
            />
          </div>

          <select
            value={religion}
            onChange={(e) => {
              setReligion(e.target.value);
              setTradition('all');
            }}
            aria-label="Filter by community"
            className="min-h-[46px] px-3.5 rounded-xl border border-[#E9DCC5] bg-[#FAF9F6] text-sm text-[#292A28]"
          >
            <option value="all">All Communities</option>
            {config.religions
              .filter((r) => r.id !== 'undisclosed')
              .map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
          </select>

          <select
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            aria-label="Sort results"
            className="min-h-[46px] px-3.5 rounded-xl border border-[#E9DCC5] bg-[#FAF9F6] text-sm text-[#292A28]"
          >
            <option value="recommended">Sort: Recommended</option>
            <option value="highest_rated">Highest Rated</option>
            <option value="most_experienced">Most Experienced</option>
            <option value="nearest">Nearest First</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
          </select>
        </div>

        {/* Expandable Filter Panel */}
        {showFilters && (
          <div className="pt-4 border-t border-[#E9DCC5] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#77746F] mb-1">
                Tradition / Denomination
              </label>
              <select
                value={tradition}
                onChange={(e) => setTradition(e.target.value)}
                disabled={traditions.length === 0}
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#E9DCC5] bg-[#FAF9F6] text-sm disabled:opacity-50"
              >
                <option value="all">All Traditions</option>
                {traditions.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#77746F] mb-1">
                City
              </label>
              <select
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#E9DCC5] bg-[#FAF9F6] text-sm"
              >
                <option value="all">All Cities</option>
                <option value="Bengaluru">Bengaluru</option>
                <option value="Mumbai">Mumbai</option>
                <option value="New Delhi">New Delhi</option>
                <option value="Pune">Pune</option>
                <option value="Hyderabad">Hyderabad</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#77746F] mb-1">
                Language
              </label>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#E9DCC5] bg-[#FAF9F6] text-sm"
              >
                <option value="all">Any Language</option>
                <option value="English">English</option>
                <option value="Hindi">Hindi</option>
                <option value="Kannada">Kannada</option>
                <option value="Urdu">Urdu</option>
                <option value="Punjabi">Punjabi</option>
                <option value="Gujarati">Gujarati</option>
                <option value="Malayalam">Malayalam</option>
                <option value="Marathi">Marathi</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#77746F] mb-1 tabular-nums">
                Max Price: ₹{maxPrice.toLocaleString('en-IN')}
              </label>
              <input
                type="range"
                min={500}
                max={6000}
                step={250}
                value={maxPrice}
                onChange={(e) => setMaxPrice(Number(e.target.value))}
                className="w-full accent-[#A9563F] mt-2"
              />
              <div className="flex items-center justify-between mt-2">
                <label className="inline-flex items-center gap-2 text-xs text-[#292A28] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={verifiedOnly}
                    onChange={(e) => setVerifiedOnly(e.target.checked)}
                    className="w-4 h-4 accent-[#A9563F]"
                  />
                  Verified only
                </label>
                <button
                  type="button"
                  onClick={resetFilters}
                  className="text-xs font-medium text-[#A9563F] hover:underline inline-flex items-center gap-1"
                >
                  <X className="w-3 h-3" /> Reset
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Segment Selector */}
        <div className="flex items-center gap-1 p-1 bg-[#FAF9F6] border border-[#E9DCC5] rounded-xl overflow-x-auto no-scrollbar">
          {(
            [
              { id: 'practitioners', label: 'Practitioners', count: results.practitioners.length },
              { id: 'services', label: 'Services', count: results.services.length },
              { id: 'events', label: 'Events', count: results.events.length },
              { id: 'courses', label: 'Learning', count: results.courses.length },
            ] as const
          ).map((seg) => (
            <button
              key={seg.id}
              type="button"
              onClick={() => setActiveSegment(seg.id)}
              className={`min-h-[40px] px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                activeSegment === seg.id
                  ? 'bg-white text-[#292A28] shadow-xs border border-[#E9DCC5]'
                  : 'text-[#77746F] hover:text-[#292A28]'
              }`}
            >
              {seg.label} ({seg.count})
            </button>
          ))}
        </div>
      </div>

      {/* Results Area */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 animate-pulse">
          <div className="h-48 rounded-2xl bg-[#E9DCC5]/40" />
          <div className="h-48 rounded-2xl bg-[#E9DCC5]/40" />
          <div className="h-48 rounded-2xl bg-[#E9DCC5]/40" />
        </div>
      ) : (
        <>
          {activeSegment === 'practitioners' &&
            (results.practitioners.length === 0 ? (
              <EmptyState onReset={resetFilters} />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {results.practitioners.map((prac) => (
                  <div
                    key={prac.id}
                    className="bg-white border border-[#E9DCC5] rounded-2xl p-5 flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-start gap-4">
                        <EditorialImage
                          imageKey={prac.imageKey}
                          alt={prac.name}
                          className="w-16 h-16 rounded-2xl object-cover border border-[#E9DCC5] shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <h3 className="text-base font-semibold text-[#292A28] truncate">
                              {prac.name}
                            </h3>
                            {prac.verified && (
                              <BadgeCheck className="w-4 h-4 text-[#81917A] shrink-0" />
                            )}
                          </div>
                          <p className="text-xs text-[#77746F] truncate">{prac.title}</p>
                          <div className="flex items-center gap-2 text-xs text-[#77746F] mt-1.5 tabular-nums">
                            <span className="inline-flex items-center gap-1 text-[#292A28] font-semibold">
                              <Star className="w-3.5 h-3.5 fill-[#C58B46] text-[#C58B46]" />
                              {prac.rating.toFixed(1)} ({prac.reviewCount})
                            </span>
                            <span>·</span>
                            <span>{prac.distanceKm} km</span>
                          </div>
                        </div>
                      </div>
                      <p className="text-xs text-[#77746F] mt-3 leading-relaxed line-clamp-2">
                        {prac.bio}
                      </p>
                      <p className="text-xs text-[#292A28] mt-2.5">
                        Languages: {prac.languages.join(', ')}
                      </p>
                    </div>
                    <div className="flex items-center justify-between pt-4 mt-4 border-t border-[#E9DCC5]">
                      <span className="text-sm font-semibold text-[#292A28] tabular-nums">
                        From ₹{prac.startingPrice.toLocaleString('en-IN')}
                      </span>
                      <button
                        type="button"
                        onClick={() => onOpenPractitioner(prac.id)}
                        className="min-h-[44px] px-4 rounded-xl bg-[#A9563F] text-white text-xs font-semibold hover:bg-[#934833]"
                      >
                        View & Book
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ))}

          {activeSegment === 'services' &&
            (results.services.length === 0 ? (
              <EmptyState onReset={resetFilters} />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {results.services.map((srv) => (
                  <div
                    key={srv.id}
                    className="bg-white border border-[#E9DCC5] rounded-2xl p-5 flex flex-col justify-between gap-4"
                  >
                    <div>
                      <p className="text-xs text-[#77746F] mb-1 tabular-nums">
                        {srv.religionName} · {srv.traditionName} · {srv.durationMinutes} mins
                      </p>
                      <h3 className="text-base font-semibold text-[#292A28]">
                        {srv.title}
                      </h3>
                      <p className="text-xs text-[#77746F] mt-1">
                        Conducted by {srv.practitionerName}
                      </p>
                      <p className="text-xs text-[#292A28]/80 mt-2.5 leading-relaxed">
                        {srv.description}
                      </p>
                    </div>
                    <div className="flex items-center justify-between pt-3 border-t border-[#E9DCC5]">
                      <span className="text-base font-semibold text-[#292A28] tabular-nums">
                        ₹{srv.basePrice.toLocaleString('en-IN')}
                      </span>
                      <button
                        type="button"
                        onClick={() => onBookService(srv)}
                        className="min-h-[44px] px-5 rounded-xl bg-[#A9563F] text-white text-xs font-semibold hover:bg-[#934833]"
                      >
                        Book Service
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ))}

          {activeSegment === 'events' &&
            (results.events.length === 0 ? (
              <EmptyState onReset={resetFilters} />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {results.events.map((evt) => (
                  <button
                    key={evt.id}
                    type="button"
                    onClick={() => onOpenEvent(evt.id)}
                    className="text-left bg-white border border-[#E9DCC5] hover:border-[#A9563F] rounded-2xl p-4 flex gap-4 transition-colors"
                  >
                    <EditorialImage
                      imageKey={evt.imageKey}
                      alt={evt.title}
                      className="w-24 h-24 rounded-xl object-cover shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-xs text-[#77746F] tabular-nums">
                        {evt.date} · {evt.city} · {evt.mode}
                      </p>
                      <h3 className="text-base font-semibold text-[#292A28] mt-1">
                        {evt.title}
                      </h3>
                      <p className="text-xs text-[#77746F] mt-1 line-clamp-2">
                        {evt.description}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            ))}

          {activeSegment === 'courses' &&
            (results.courses.length === 0 ? (
              <EmptyState onReset={resetFilters} />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {results.courses.map((crs) => (
                  <button
                    key={crs.id}
                    type="button"
                    onClick={() => onOpenCourse(crs.id)}
                    className="text-left bg-white border border-[#E9DCC5] hover:border-[#A9563F] rounded-2xl p-4 flex gap-4 transition-colors"
                  >
                    <EditorialImage
                      imageKey={crs.imageKey}
                      alt={crs.title}
                      className="w-24 h-24 rounded-xl object-cover shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-xs text-[#77746F]">
                        {crs.religionName} · {crs.language} · {crs.level}
                      </p>
                      <h3 className="text-base font-semibold text-[#292A28] mt-1">
                        {crs.title}
                      </h3>
                      <p className="text-xs font-semibold text-[#292A28] mt-2 tabular-nums">
                        {crs.price === 0 ? 'Free' : `₹${crs.price.toLocaleString('en-IN')}`} · {crs.durationLabel}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            ))}
        </>
      )}
    </div>
  );
}

function EmptyState({ onReset }: { onReset: () => void }) {
  return (
    <div className="bg-white border border-[#E9DCC5] rounded-2xl p-8 text-center">
      <p className="font-display text-2xl text-[#292A28] font-semibold">
        No matching results found
      </p>
      <p className="text-sm text-[#77746F] mt-1 mb-4">
        Try broadening your city, price ceiling, or community filter.
      </p>
      <button
        type="button"
        onClick={onReset}
        className="min-h-[44px] px-5 rounded-xl bg-[#A9563F] text-white text-sm font-medium"
      >
        Clear All Filters
      </button>
    </div>
  );
}
