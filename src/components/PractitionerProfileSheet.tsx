import { useEffect, useState } from 'react';
import {
  Award,
  BadgeCheck,
  Calendar,
  Heart,
  MapPin,
  MessageSquare,
  Share2,
  Star,
  X,
} from 'lucide-react';
import { api } from '../api/client';
import type { Practitioner, Review, RitualService, UserProfile } from '../types/rituals';
import { EditorialImage } from './BrandMark';

interface PractitionerProfileSheetProps {
  practitionerId: string;
  user: UserProfile;
  onClose: () => void;
  onBookService: (service: RitualService) => void;
  onStartChat: (practitioner: Practitioner) => void;
  onUserUpdated: (user: UserProfile) => void;
}

export function PractitionerProfileSheet({
  practitionerId,
  user,
  onClose,
  onBookService,
  onStartChat,
  onUserUpdated,
}: PractitionerProfileSheetProps) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [shareNote, setShareNote] = useState('');
  const [detail, setDetail] = useState<{
    practitioner: Practitioner;
    services: RitualService[];
    reviews: Review[];
    availability: { date: string; slots: { time: string; available: boolean }[] }[];
  } | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .getPractitionerDetail(practitionerId)
      .then((res) => {
        if (active) setDetail(res);
      })
      .catch((e) => {
        if (active) setError(e instanceof Error ? e.message : 'Unable to load profile.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [practitionerId]);

  const isFavourite = user.favouritePractitionerIds.includes(practitionerId);

  const handleToggleFav = async () => {
    const res = await api.toggleFavourite('practitioner', practitionerId);
    onUserUpdated(res.user);
  };

  const handleShare = async () => {
    if (!detail) return;
    const text = `${detail.practitioner.name} — ${detail.practitioner.title} on MY RITUALS`;
    try {
      await navigator.clipboard.writeText(text);
      setShareNote('Profile summary copied to clipboard.');
    } catch {
      setShareNote('Ready to share profile.');
    }
    setTimeout(() => setShareNote(''), 3000);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#292A28]/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Practitioner Profile"
    >
      <div className="bg-[#FAF9F6] w-full max-w-3xl max-h-[92vh] rounded-t-3xl sm:rounded-3xl border border-[#E9DCC5] flex flex-col overflow-hidden">
        {/* Top bar */}
        <div className="px-5 py-3.5 bg-white border-b border-[#E9DCC5] flex items-center justify-between shrink-0">
          <span className="text-sm font-semibold text-[#292A28]">
            Practitioner Profile
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handleToggleFav}
              aria-label={isFavourite ? 'Remove from favourites' : 'Save to favourites'}
              className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center hover:bg-[#FAF9F6]"
            >
              <Heart
                className={`w-5 h-5 ${
                  isFavourite ? 'fill-[#A9563F] text-[#A9563F]' : 'text-[#77746F]'
                }`}
              />
            </button>
            <button
              type="button"
              onClick={handleShare}
              aria-label="Share profile"
              className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center hover:bg-[#FAF9F6]"
            >
              <Share2 className="w-5 h-5 text-[#77746F]" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close profile"
              className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center hover:bg-[#FAF9F6]"
            >
              <X className="w-5 h-5 text-[#292A28]" />
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6">
          {shareNote && (
            <div className="p-3 rounded-xl bg-[#81917A]/15 text-xs font-medium text-[#292A28]">
              {shareNote}
            </div>
          )}

          {loading ? (
            <div className="space-y-4 animate-pulse">
              <div className="h-28 rounded-2xl bg-[#E9DCC5]/40" />
              <div className="h-40 rounded-2xl bg-[#E9DCC5]/30" />
            </div>
          ) : error || !detail ? (
            <p className="text-sm text-[#A9563F]">{error || 'Profile unavailable.'}</p>
          ) : (
            <>
              {/* Identity Header */}
              <div className="bg-white border border-[#E9DCC5] rounded-2xl p-5 flex flex-col sm:flex-row gap-5 items-start">
                <EditorialImage
                  imageKey={detail.practitioner.imageKey}
                  alt={detail.practitioner.name}
                  className="w-24 h-24 rounded-2xl object-cover border border-[#E9DCC5] shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#292A28]">
                      {detail.practitioner.name}
                    </h2>
                    {detail.practitioner.verified && (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-[#81917A]">
                        <BadgeCheck className="w-4 h-4" />
                        Verified Credentials
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-[#77746F] mt-0.5">
                    {detail.practitioner.title}
                  </p>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#77746F] mt-3 tabular-nums">
                    <span className="inline-flex items-center gap-1 font-semibold text-[#292A28]">
                      <Star className="w-3.5 h-3.5 fill-[#C58B46] text-[#C58B46]" />
                      {detail.practitioner.rating.toFixed(1)} ({detail.practitioner.reviewCount} reviews)
                    </span>
                    <span>·</span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-[#A9563F]" />
                      {detail.practitioner.city}
                    </span>
                    <span>·</span>
                    <span>{detail.practitioner.experienceYears} years experience</span>
                  </div>
                  <p className="text-xs text-[#292A28] mt-2">
                    Languages: {detail.practitioner.languages.join(', ')}
                  </p>
                </div>
              </div>

              {/* About & Expertise */}
              <div className="bg-white border border-[#E9DCC5] rounded-2xl p-5 space-y-4">
                <div>
                  <h3 className="text-sm font-semibold text-[#292A28] mb-1.5">
                    About
                  </h3>
                  <p className="text-sm text-[#77746F] leading-relaxed">
                    {detail.practitioner.bio}
                  </p>
                </div>

                <div className="pt-3 border-t border-[#E9DCC5]">
                  <h3 className="text-sm font-semibold text-[#292A28] mb-2">
                    Areas of Expertise
                  </h3>
                  <p className="text-xs text-[#292A28]">
                    {detail.practitioner.expertise.join(' · ')}
                  </p>
                </div>

                {/* Verified Qualifications */}
                <div className="pt-3 border-t border-[#E9DCC5]">
                  <h3 className="text-sm font-semibold text-[#292A28] mb-2.5 flex items-center gap-1.5">
                    <Award className="w-4 h-4 text-[#C58B46]" />
                    Verified Qualifications
                  </h3>
                  <div className="space-y-2.5">
                    {detail.practitioner.qualifications
                      .filter((q) => q.verified)
                      .map((q) => (
                        <div
                          key={q.id}
                          className="p-3 rounded-xl bg-[#FAF9F6] border border-[#E9DCC5] flex items-start justify-between gap-3"
                        >
                          <div>
                            <p className="text-xs font-semibold text-[#292A28]">
                              {q.name}
                            </p>
                            <p className="text-xs text-[#77746F] mt-0.5">
                              {q.institution} · {q.specialisation}
                            </p>
                          </div>
                          <span className="text-xs text-[#77746F] tabular-nums shrink-0">
                            {q.year}
                          </span>
                        </div>
                      ))}
                  </div>
                </div>
              </div>

              {/* Services */}
              <div className="space-y-3">
                <h3 className="font-display text-2xl font-semibold text-[#292A28]">
                  Services Offered
                </h3>
                {detail.services.map((srv) => (
                  <div
                    key={srv.id}
                    className="bg-white border border-[#E9DCC5] rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div>
                      <p className="text-xs text-[#77746F] tabular-nums">
                        {srv.religionName} · {srv.traditionName} · {srv.durationMinutes} mins
                      </p>
                      <h4 className="text-base font-semibold text-[#292A28] mt-0.5">
                        {srv.title}
                      </h4>
                      <p className="text-xs text-[#77746F] mt-1">
                        {srv.description}
                      </p>
                    </div>
                    <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                      <span className="text-base font-semibold text-[#292A28] tabular-nums">
                        ₹{srv.basePrice.toLocaleString('en-IN')}
                      </span>
                      <button
                        type="button"
                        onClick={() => onBookService(srv)}
                        className="min-h-[44px] px-4 rounded-xl bg-[#A9563F] text-white text-xs font-semibold hover:bg-[#934833] whitespace-nowrap"
                      >
                        Book Now
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Live Availability Preview */}
              <div className="bg-white border border-[#E9DCC5] rounded-2xl p-5">
                <h3 className="text-sm font-semibold text-[#292A28] mb-3 flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-[#A9563F]" />
                  Upcoming Live Availability
                </h3>
                <div className="space-y-2.5">
                  {detail.availability.map((day) => (
                    <div
                      key={day.date}
                      className="flex flex-wrap items-center justify-between gap-2 text-xs py-1.5 border-b last:border-b-0 border-[#E9DCC5]/60"
                    >
                      <span className="font-semibold text-[#292A28] tabular-nums">
                        {day.date}
                      </span>
                      <div className="flex flex-wrap gap-2">
                        {day.slots.map((s) => (
                          <span
                            key={s.time}
                            className={`px-2.5 py-1 rounded-lg tabular-nums ${
                              s.available
                                ? 'bg-[#FAF9F6] border border-[#E9DCC5] text-[#292A28]'
                                : 'bg-[#E9DCC5]/40 text-[#77746F] line-through'
                            }`}
                          >
                            {s.time}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Reviews */}
              <div className="bg-white border border-[#E9DCC5] rounded-2xl p-5 space-y-3">
                <h3 className="text-sm font-semibold text-[#292A28]">
                  Family Reviews ({detail.reviews.length})
                </h3>
                {detail.reviews.length === 0 ? (
                  <p className="text-xs text-[#77746F]">
                    Verified reviews appear here once families complete bookings.
                  </p>
                ) : (
                  detail.reviews.map((rev) => (
                    <div
                      key={rev.id}
                      className="p-3.5 rounded-xl bg-[#FAF9F6] border border-[#E9DCC5]/70 space-y-1.5"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-[#292A28]">
                          {rev.customerName} · {rev.serviceTitle}
                        </span>
                        <span className="font-semibold text-[#292A28] tabular-nums">
                          {rev.ratings.overall}.0 ★
                        </span>
                      </div>
                      <p className="text-xs text-[#77746F] leading-relaxed">
                        {rev.comment}
                      </p>
                      {rev.practitionerReply && (
                        <p className="text-xs text-[#A9563F] pt-1">
                          Response: {rev.practitionerReply}
                        </p>
                      )}
                    </div>
                  ))
                )}
              </div>
            </>
          )}
        </div>

        {/* Sticky Action Bar */}
        {detail && (
          <div className="px-5 py-3.5 bg-white border-t border-[#E9DCC5] flex items-center justify-between gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onStartChat(detail.practitioner)}
              className="min-h-[46px] px-4 rounded-xl border border-[#E9DCC5] bg-[#FAF9F6] text-sm font-semibold text-[#292A28] inline-flex items-center gap-2 hover:bg-[#E9DCC5]/40"
            >
              <MessageSquare className="w-4 h-4 text-[#A9563F]" />
              Message
            </button>
            {detail.services[0] && (
              <button
                type="button"
                onClick={() => onBookService(detail.services[0])}
                className="flex-1 min-h-[46px] px-5 rounded-xl bg-[#A9563F] text-white text-sm font-semibold hover:bg-[#934833]"
              >
                Book {detail.services[0].title}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
