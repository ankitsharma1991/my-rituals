import { useEffect, useState } from 'react';
import {
  Bell,
  CalendarClock,
  CheckCircle2,
  CreditCard,
  Globe,
  Heart,
  MapPin,
  Printer,
  Shield,
  Star,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { api } from '../api/client';
import type {
  AppConfig,
  Booking,
  UserProfile,
  UserRole,
} from '../types/rituals';

interface ProfileViewProps {
  user: UserProfile;
  config: AppConfig;
  onUserUpdated: (user: UserProfile) => void;
  onOpenPractitioner: (id: string) => void;
  onStartOnboarding: () => void;
}

const ROLE_LABELS: { id: UserRole; label: string; desc: string }[] = [
  { id: 'customer', label: 'Customer', desc: 'Discover, book & attend' },
  { id: 'practitioner', label: 'Practitioner', desc: 'Manage bookings & earnings' },
  { id: 'organiser', label: 'Event Organiser', desc: 'Host events & check-ins' },
  { id: 'instructor', label: 'Instructor', desc: 'Publish courses & students' },
];

export function ProfileView({
  user,
  config,
  onUserUpdated,
  onOpenPractitioner,
  onStartOnboarding,
}: ProfileViewProps) {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [section, setSection] = useState<
    'overview' | 'bookings' | 'preferences' | 'privacy'
  >('overview');
  const [statusNote, setStatusNote] = useState('');

  // Reschedule modal
  const [rescheduleTarget, setRescheduleTarget] = useState<Booking | null>(null);
  const [newDate, setNewDate] = useState('2026-11-18');
  const [newSlot, setNewSlot] = useState('11:00 AM');

  // Review modal
  const [reviewTarget, setReviewTarget] = useState<Booking | null>(null);
  const [ratings, setRatings] = useState({
    professionalism: 5,
    punctuality: 5,
    communication: 5,
    serviceQuality: 5,
    overall: 5,
  });
  const [reviewComment, setReviewComment] = useState('');

  // Address form
  const [addrLabel, setAddrLabel] = useState('');
  const [addrLine, setAddrLine] = useState('');
  const [addrCity, setAddrCity] = useState(user.city || 'Bengaluru');
  const [addrPin, setAddrPin] = useState(user.pinCode || '560038');

  // Confirm erasure state
  const [confirmDelete, setConfirmDelete] = useState(false);

  const loadBookings = () => {
    api.getBookings().then((res) => setBookings(res.bookings));
  };

  useEffect(() => {
    loadBookings();
  }, [user.id]);

  const showToast = (msg: string) => {
    setStatusNote(msg);
    setTimeout(() => setStatusNote(''), 3500);
  };

  const handleRoleSwitch = async (role: UserRole) => {
    const res = await api.switchRole(role);
    onUserUpdated(res.user);
    showToast(`Switched active workspace to ${ROLE_LABELS.find((r) => r.id === role)?.label}.`);
  };

  const handleCancelBooking = async (b: Booking) => {
    const res = await api.updateBookingStatus(b.id, {
      action: 'cancel',
      reason: 'Customer requested cancellation',
    });
    setBookings((prev) =>
      prev.map((item) => (item.id === res.booking.id ? res.booking : item))
    );
    showToast(`Booking ${b.receiptNumber} updated: ${res.booking.status}.`);
  };

  const handleRescheduleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rescheduleTarget) return;
    try {
      const res = await api.updateBookingStatus(rescheduleTarget.id, {
        action: 'reschedule',
        newDate,
        newTimeSlot: newSlot,
      });
      setBookings((prev) =>
        prev.map((item) => (item.id === res.booking.id ? res.booking : item))
      );
      setRescheduleTarget(null);
      showToast(`Rescheduled ${res.booking.receiptNumber} to ${newDate} at ${newSlot}.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to reschedule slot.');
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewTarget) return;
    const res = await api.submitReview(reviewTarget.id, {
      ratings,
      comment: reviewComment,
    });
    setBookings((prev) =>
      prev.map((item) => (item.id === res.booking.id ? res.booking : item))
    );
    setReviewTarget(null);
    setReviewComment('');
    showToast('Thank you. Your verified review has been published.');
  };

  const handleToggleReligion = async (relId: string) => {
    let updated: string[];
    if (relId === 'undisclosed') {
      updated = ['undisclosed'];
    } else {
      const base = user.selectedReligions.filter((r) => r !== 'undisclosed');
      updated = base.includes(relId)
        ? base.filter((r) => r !== relId)
        : [...base, relId];
      if (updated.length === 0) updated = ['undisclosed'];
    }
    const res = await api.updatePreferences({
      selectedReligions: updated,
      consentNote: `Updated community personalisation preferences (${updated.join(', ')})`,
    });
    onUserUpdated(res.user);
    showToast('Community preferences updated.');
  };

  const handleLanguageChange = async (code: string) => {
    const res = await api.updatePreferences({ preferredLanguage: code });
    onUserUpdated(res.user);
    showToast('Display language preference saved.');
  };

  const handleNotificationToggle = async (
    key: keyof UserProfile['notificationPrefs']
  ) => {
    const res = await api.updatePreferences({
      notificationPrefs: {
        ...user.notificationPrefs,
        [key]: !user.notificationPrefs[key],
      },
    });
    onUserUpdated(res.user);
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!addrLabel || !addrLine) return;
    const res = await api.addAddress({
      label: addrLabel,
      line1: addrLine,
      city: addrCity,
      pinCode: addrPin,
    });
    onUserUpdated(res.user);
    setAddrLabel('');
    setAddrLine('');
    showToast('Saved address added.');
  };

  const handleEraseData = async () => {
    const res = await api.deleteAccountData();
    if (res.user) onUserUpdated(res.user);
    setConfirmDelete(false);
    showToast('Personal preferences & family records erased per DPDP Act.');
  };

  return (
    <div className="space-y-6">
      {/* Header Identity */}
      <div className="bg-white border border-[#E9DCC5] rounded-3xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs text-[#77746F]">
            Active Role: <span className="font-semibold text-[#A9563F]">{ROLE_LABELS.find((r) => r.id === user.activeRole)?.label}</span>
          </p>
          <h1 className="font-display text-3xl font-semibold text-[#292A28] mt-0.5">
            {user.name}
          </h1>
          <p className="text-xs text-[#77746F] mt-1 tabular-nums">
            {user.phone} · {user.city} {user.pinCode}
          </p>
        </div>
        <button
          type="button"
          onClick={onStartOnboarding}
          className="min-h-[44px] px-4 rounded-xl border border-[#E9DCC5] bg-[#FAF9F6] text-xs font-semibold text-[#292A28] inline-flex items-center gap-2 self-start sm:self-auto hover:border-[#A9563F]"
        >
          <UserPlus className="w-4 h-4 text-[#A9563F]" />
          Sign Out / Splash & Login
        </button>
      </div>

      {statusNote && (
        <div className="p-3.5 rounded-2xl bg-[#81917A]/15 border border-[#81917A]/40 text-xs font-medium text-[#292A28] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#81917A]" />
          <span>{statusNote}</span>
        </div>
      )}

      {/* Role Switcher */}
      <div className="bg-white border border-[#E9DCC5] rounded-2xl p-5">
        <h2 className="text-sm font-semibold text-[#292A28] mb-3">
          Switch Active Role (Single Account)
        </h2>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
          {ROLE_LABELS.map((r) => {
            const active = user.activeRole === r.id;
            return (
              <button
                key={r.id}
                type="button"
                onClick={() => handleRoleSwitch(r.id)}
                className={`p-3.5 rounded-xl border text-left transition-colors min-h-[72px] ${
                  active
                    ? 'border-[#A9563F] bg-[#A9563F]/[0.06]'
                    : 'border-[#E9DCC5] bg-[#FAF9F6]/60 hover:bg-[#FAF9F6]'
                }`}
              >
                <span className="text-xs font-semibold text-[#292A28] block">
                  {r.label}
                </span>
                <span className="text-[11px] text-[#77746F] mt-0.5 block">
                  {r.desc}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Sub-navigation */}
      <div className="flex items-center gap-1 p-1 bg-white border border-[#E9DCC5] rounded-xl overflow-x-auto no-scrollbar">
        {(
          [
            { id: 'overview', label: 'Saved & Addresses' },
            { id: 'bookings', label: `Bookings & Receipts (${bookings.length})` },
            { id: 'preferences', label: 'Communities & Language' },
            { id: 'privacy', label: 'Privacy & Notifications' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSection(t.id)}
            className={`min-h-[40px] px-4 rounded-lg text-xs font-semibold whitespace-nowrap ${
              section === t.id ? 'bg-[#292A28] text-white' : 'text-[#77746F]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* SECTION: OVERVIEW (FAVOURITES & ADDRESSES) */}
      {section === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white border border-[#E9DCC5] rounded-2xl p-5 space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#292A28]">
              <Heart className="w-4 h-4 text-[#A9563F]" />
              <span>Favourite Practitioners ({user.favouritePractitionerIds.length})</span>
            </div>
            {user.favouritePractitionerIds.length === 0 ? (
              <p className="text-xs text-[#77746F]">
                Tap the heart icon on any practitioner profile to save them here.
              </p>
            ) : (
              <div className="space-y-2">
                {user.favouritePractitionerIds.map((pid) => (
                  <button
                    key={pid}
                    type="button"
                    onClick={() => onOpenPractitioner(pid)}
                    className="w-full p-3 rounded-xl bg-[#FAF9F6] border border-[#E9DCC5] text-left text-xs font-semibold text-[#292A28] hover:border-[#A9563F]"
                  >
                    Practitioner ID: {pid} — View Profile →
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white border border-[#E9DCC5] rounded-2xl p-5 space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#292A28]">
              <MapPin className="w-4 h-4 text-[#A9563F]" />
              <span>Saved Addresses ({user.addresses.length})</span>
            </div>
            <div className="space-y-2">
              {user.addresses.map((a) => (
                <div
                  key={a.id}
                  className="p-3 rounded-xl bg-[#FAF9F6] border border-[#E9DCC5] text-xs"
                >
                  <p className="font-semibold text-[#292A28]">{a.label}</p>
                  <p className="text-[#77746F]">
                    {a.line1}, {a.city} {a.pinCode}
                  </p>
                </div>
              ))}
            </div>
            <form onSubmit={handleAddAddress} className="pt-2 border-t border-[#E9DCC5] space-y-2">
              <div className="grid grid-cols-2 gap-2">
                <input
                  value={addrLabel}
                  onChange={(e) => setAddrLabel(e.target.value)}
                  placeholder="Label (e.g. Home)"
                  className="min-h-[40px] px-3 rounded-xl border border-[#E9DCC5] bg-[#FAF9F6] text-xs"
                />
                <input
                  value={addrPin}
                  onChange={(e) => setAddrPin(e.target.value)}
                  placeholder="PIN Code"
                  className="min-h-[40px] px-3 rounded-xl border border-[#E9DCC5] bg-[#FAF9F6] text-xs font-mono-tabular"
                />
              </div>
              <input
                value={addrLine}
                onChange={(e) => setAddrLine(e.target.value)}
                placeholder="Street, House/Flat No."
                className="w-full min-h-[40px] px-3 rounded-xl border border-[#E9DCC5] bg-[#FAF9F6] text-xs"
              />
              <input
                value={addrCity}
                onChange={(e) => setAddrCity(e.target.value)}
                placeholder="City"
                className="w-full min-h-[40px] px-3 rounded-xl border border-[#E9DCC5] bg-[#FAF9F6] text-xs"
              />
              <button
                type="submit"
                className="w-full min-h-[42px] rounded-xl bg-[#292A28] text-white text-xs font-semibold"
              >
                Save Address
              </button>
            </form>
          </div>
        </div>
      )}

      {/* SECTION: BOOKINGS & TRANSACTIONS */}
      {section === 'bookings' && (
        <div className="space-y-4">
          {bookings.length === 0 ? (
            <div className="bg-white border border-[#E9DCC5] rounded-2xl p-8 text-center text-sm text-[#77746F]">
              No bookings yet.
            </div>
          ) : (
            bookings.map((b) => (
              <div
                key={b.id}
                className="bg-white border border-[#E9DCC5] rounded-2xl p-5 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-xs text-[#77746F] tabular-nums">
                      {b.receiptNumber} · {b.date} at {b.timeSlot} · {b.status.replace('_', ' ')}
                    </p>
                    <h3 className="text-base font-semibold text-[#292A28] mt-0.5">
                      {b.serviceTitle}
                    </h3>
                    <p className="text-xs text-[#77746F]">
                      With {b.practitionerName}
                      {b.forFamilyMemberName ? ` · For ${b.forFamilyMemberName}` : ''}
                    </p>
                  </div>
                  <div className="text-right tabular-nums">
                    <span className="text-base font-semibold text-[#292A28] block">
                      ₹{b.totalAmount.toLocaleString('en-IN')}
                    </span>
                    <span className="text-xs text-[#77746F] inline-flex items-center gap-1">
                      <CreditCard className="w-3 h-3" /> {b.paymentStatus}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 pt-3 border-t border-[#E9DCC5]">
                  {['awaiting_acceptance', 'confirmed'].includes(b.status) && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setRescheduleTarget(b);
                          setNewDate(b.date);
                          setNewSlot(b.timeSlot);
                        }}
                        className="min-h-[40px] px-3.5 rounded-xl border border-[#E9DCC5] bg-[#FAF9F6] text-xs font-semibold text-[#292A28] inline-flex items-center gap-1.5"
                      >
                        <CalendarClock className="w-3.5 h-3.5" /> Reschedule
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCancelBooking(b)}
                        className="min-h-[40px] px-3.5 rounded-xl border border-[#E9DCC5] text-xs font-semibold text-[#A9563F]"
                      >
                        Cancel & Refund
                      </button>
                    </>
                  )}
                  {b.status === 'completed' && !b.reviewed && (
                    <button
                      type="button"
                      onClick={() => setReviewTarget(b)}
                      className="min-h-[40px] px-4 rounded-xl bg-[#A9563F] text-white text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      <Star className="w-3.5 h-3.5" /> Leave Verified Review
                    </button>
                  )}
                  {b.reviewed && (
                    <span className="text-xs font-medium text-[#81917A] py-2">
                      Review submitted
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="min-h-[40px] px-3.5 rounded-xl border border-[#E9DCC5] text-xs font-medium text-[#77746F] inline-flex items-center gap-1.5 ml-auto"
                  >
                    <Printer className="w-3.5 h-3.5" /> Receipt
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* SECTION: COMMUNITIES & LANGUAGE */}
      {section === 'preferences' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white border border-[#E9DCC5] rounded-2xl p-5 space-y-3">
            <h3 className="text-sm font-semibold text-[#292A28]">
              Community & Religion Preferences (Private)
            </h3>
            <p className="text-xs text-[#77746F]">
              Used strictly for your personalised home screen and calendar. Never displayed publicly.
            </p>
            <div className="flex flex-wrap gap-2">
              {config.religions.map((r) => {
                const active = user.selectedReligions.includes(r.id);
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => handleToggleReligion(r.id)}
                    className={`min-h-[40px] px-3.5 rounded-xl border text-xs font-semibold ${
                      active
                        ? 'bg-[#A9563F] text-white border-[#A9563F]'
                        : 'bg-[#FAF9F6] text-[#292A28] border-[#E9DCC5]'
                    }`}
                  >
                    {r.name}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="bg-white border border-[#E9DCC5] rounded-2xl p-5 space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#292A28]">
              <Globe className="w-4 h-4 text-[#A9563F]" />
              <span>Language Preference (Supports RTL)</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {config.languages.map((l) => (
                <button
                  key={l.code}
                  type="button"
                  onClick={() => handleLanguageChange(l.code)}
                  className={`min-h-[44px] px-3 rounded-xl border text-left text-xs ${
                    user.preferredLanguage === l.code
                      ? 'border-[#A9563F] bg-[#A9563F]/[0.06] font-semibold'
                      : 'border-[#E9DCC5] bg-[#FAF9F6]'
                  }`}
                >
                  {l.nativeName} · {l.name}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SECTION: PRIVACY & NOTIFICATIONS */}
      {section === 'privacy' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white border border-[#E9DCC5] rounded-2xl p-5 space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#292A28]">
              <Bell className="w-4 h-4 text-[#A9563F]" />
              <span>Notification Consent Channels</span>
            </div>
            {(
              [
                { key: 'push', label: 'Push Notifications (Booking & Reminder alerts)' },
                { key: 'sms', label: 'SMS Alerts (OTP & Time-sensitive updates)' },
                { key: 'email', label: 'Email Receipts & Course Summaries' },
                { key: 'whatsapp', label: 'WhatsApp Updates (Explicit Opt-in)' },
              ] as const
            ).map((ch) => (
              <label
                key={ch.key}
                className="flex items-center justify-between p-3 rounded-xl bg-[#FAF9F6] border border-[#E9DCC5] text-xs cursor-pointer"
              >
                <span className="font-medium text-[#292A28]">{ch.label}</span>
                <input
                  type="checkbox"
                  checked={user.notificationPrefs[ch.key]}
                  onChange={() => handleNotificationToggle(ch.key)}
                  className="w-4 h-4 accent-[#A9563F]"
                />
              </label>
            ))}
          </div>

          <div className="bg-white border border-[#E9DCC5] rounded-2xl p-5 space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#292A28]">
              <Shield className="w-4 h-4 text-[#81917A]" />
              <span>DPDP Act Consent Ledger & Erasure</span>
            </div>
            <div className="space-y-2 max-h-40 overflow-y-auto">
              {user.consentHistory.map((c) => (
                <div
                  key={c.id}
                  className="p-2.5 rounded-xl bg-[#FAF9F6] border border-[#E9DCC5] text-xs"
                >
                  <p className="font-medium text-[#292A28]">{c.purpose}</p>
                  <p className="text-[#77746F] tabular-nums mt-0.5">
                    {new Date(c.timestamp).toLocaleString()}
                  </p>
                </div>
              ))}
            </div>

            {!confirmDelete ? (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="min-h-[44px] px-4 rounded-xl border border-[#A9563F]/40 text-xs font-semibold text-[#A9563F] inline-flex items-center gap-2"
              >
                <Trash2 className="w-4 h-4" />
                Request Data Erasure / Delete Account
              </button>
            ) : (
              <div className="p-3.5 rounded-xl bg-[#A9563F]/10 border border-[#A9563F]/30 space-y-2 text-xs">
                <p className="font-semibold text-[#292A28]">
                  Confirm clearing personal community & family data?
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={handleEraseData}
                    className="min-h-[38px] px-4 rounded-lg bg-[#A9563F] text-white font-semibold"
                  >
                    Confirm Erasure
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="min-h-[38px] px-4 rounded-lg bg-white border border-[#E9DCC5] font-semibold"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* RESCHEDULE MODAL */}
      {rescheduleTarget && (
        <div
          className="fixed inset-0 z-50 bg-[#292A28]/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleRescheduleSubmit}
            className="bg-white w-full max-w-md rounded-3xl border border-[#E9DCC5] p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-[#292A28]">
                Reschedule {rescheduleTarget.receiptNumber}
              </h3>
              <button type="button" onClick={() => setRescheduleTarget(null)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">New Date</label>
              <input
                type="date"
                value={newDate}
                onChange={(e) => setNewDate(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#E9DCC5] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">New Time Slot</label>
              <select
                value={newSlot}
                onChange={(e) => setNewSlot(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-[#E9DCC5] text-sm"
              >
                <option>07:30 AM</option>
                <option>09:30 AM</option>
                <option>11:00 AM</option>
                <option>04:00 PM</option>
                <option>05:30 PM</option>
              </select>
            </div>
            <button
              type="submit"
              className="w-full min-h-[46px] rounded-xl bg-[#A9563F] text-white text-sm font-semibold"
            >
              Confirm Reschedule
            </button>
          </form>
        </div>
      )}

      {/* VERIFIED REVIEW MODAL */}
      {reviewTarget && (
        <div
          className="fixed inset-0 z-50 bg-[#292A28]/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleReviewSubmit}
            className="bg-white w-full max-w-md rounded-3xl border border-[#E9DCC5] p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-[#292A28]">
                Review {reviewTarget.serviceTitle}
              </h3>
              <button type="button" onClick={() => setReviewTarget(null)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            {(
              [
                'professionalism',
                'punctuality',
                'communication',
                'serviceQuality',
                'overall',
              ] as const
            ).map((key) => (
              <div key={key} className="flex items-center justify-between text-xs">
                <span className="capitalize font-medium text-[#292A28]">
                  {key.replace('Quality', ' Quality')}
                </span>
                <div className="flex gap-1">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setRatings((r) => ({ ...r, [key]: n }))}
                      className="p-1"
                    >
                      <Star
                        className={`w-4 h-4 ${
                          n <= ratings[key]
                            ? 'fill-[#C58B46] text-[#C58B46]'
                            : 'text-[#E9DCC5]'
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </div>
            ))}
            <textarea
              required
              rows={3}
              value={reviewComment}
              onChange={(e) => setReviewComment(e.target.value)}
              placeholder="Share how the ceremony or session went for your family..."
              className="w-full p-3 rounded-xl border border-[#E9DCC5] bg-[#FAF9F6] text-sm"
            />
            <button
              type="submit"
              className="w-full min-h-[46px] rounded-xl bg-[#A9563F] text-white text-sm font-semibold"
            >
              Submit Verified Review
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
