import { useEffect, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  MapPin,
  Plus,
  QrCode,
  Ticket,
  Users,
  X,
} from 'lucide-react';
import { api } from '../api/client';
import type {
  AppConfig,
  CommunityEvent,
  EventRegistration,
  UserProfile,
} from '../types/rituals';
import { EditorialImage, QRCodeDisplay } from './BrandMark';

interface EventsViewProps {
  config: AppConfig;
  user: UserProfile;
  initialEventId?: string | null;
  onClearInitialEvent?: () => void;
}

export function EventsView({
  config,
  user,
  initialEventId,
  onClearInitialEvent,
}: EventsViewProps) {
  const [events, setEvents] = useState<CommunityEvent[]>([]);
  const [registrations, setRegistrations] = useState<EventRegistration[]>([]);
  const [organised, setOrganised] = useState<CommunityEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'browse' | 'tickets' | 'organiser'>('browse');
  const [religionFilter, setReligionFilter] = useState('all');

  const [selectedEvent, setSelectedEvent] = useState<CommunityEvent | null>(null);
  const [ticketTypeId, setTicketTypeId] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [registering, setRegistering] = useState(false);
  const [regError, setRegError] = useState('');
  const [activeTicket, setActiveTicket] = useState<EventRegistration | null>(null);

  // Event creation wizard state
  const [showCreate, setShowCreate] = useState(false);
  const [formTitle, setFormTitle] = useState('');
  const [formCategory, setFormCategory] = useState('Community gatherings');
  const [formReligion, setFormReligion] = useState('other');
  const [formDate, setFormDate] = useState('2026-11-28');
  const [formStart, setFormStart] = useState('06:00 PM');
  const [formEnd, setFormEnd] = useState('08:00 PM');
  const [formVenue, setFormVenue] = useState('');
  const [formCity, setFormCity] = useState(user.city || 'Bengaluru');
  const [formMode, setFormMode] = useState<'offline' | 'online' | 'hybrid'>('offline');
  const [formCapacity, setFormCapacity] = useState(60);
  const [formPrice, setFormPrice] = useState(0);
  const [formDesc, setFormDesc] = useState('');

  // Organiser QR check-in lookup
  const [scanToken, setScanToken] = useState('');
  const [checkInNote, setCheckInNote] = useState('');

  const loadEvents = async () => {
    setLoading(true);
    try {
      const res = await api.getEvents();
      setEvents(res.events);
      setRegistrations(res.myRegistrations);
      setOrganised(res.organisedEvents);
      if (initialEventId) {
        const target = res.events.find((e) => e.id === initialEventId);
        if (target) {
          setSelectedEvent(target);
          setTicketTypeId(target.ticketTypes[0]?.id || '');
        }
        onClearInitialEvent?.();
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEvents();
  }, [initialEventId]);

  const handleRegister = async () => {
    if (!selectedEvent) return;
    setRegError('');
    setRegistering(true);
    try {
      const res = await api.registerEvent(selectedEvent.id, {
        ticketTypeId: ticketTypeId || selectedEvent.ticketTypes[0].id,
        quantity,
      });
      setRegistrations((prev) => [res.registration, ...prev]);
      setEvents((prev) =>
        prev.map((e) => (e.id === res.event.id ? res.event : e))
      );
      setSelectedEvent(null);
      setActiveTicket(res.registration);
      setTab('tickets');
    } catch (e) {
      setRegError(e instanceof Error ? e.message : 'Registration failed.');
    } finally {
      setRegistering(false);
    }
  };

  const handleCreateEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await api.createEvent({
      title: formTitle,
      category: formCategory,
      religionId: formReligion,
      description: formDesc,
      date: formDate,
      startTime: formStart,
      endTime: formEnd,
      venue: formVenue,
      city: formCity,
      mode: formMode,
      capacity: formCapacity,
      ticketPrice: formPrice,
      ticketName: formPrice > 0 ? 'Standard Entry' : 'Free Community Pass',
    });
    setEvents((prev) => [res.event, ...prev]);
    setOrganised((prev) => [res.event, ...prev]);
    setShowCreate(false);
    setFormTitle('');
    setFormVenue('');
    setFormDesc('');
    setTab('organiser');
  };

  const handleCheckIn = async (token: string) => {
    setCheckInNote('');
    try {
      const res = await api.toggleTicketCheckIn(token.trim());
      setRegistrations((prev) =>
        prev.map((r) => (r.id === res.registration.id ? res.registration : r))
      );
      setCheckInNote(
        `${res.registration.attendeeName} (${res.registration.qrCodeToken}) marked ${
          res.registration.checkedIn ? 'Checked In' : 'Pending'
        }.`
      );
    } catch (e) {
      setCheckInNote(e instanceof Error ? e.message : 'Ticket not found.');
    }
  };

  const filteredEvents = events.filter(
    (e) => religionFilter === 'all' || e.religionId === religionFilter
  );

  const organiserRevenue = organised.reduce(
    (sum, evt) =>
      sum +
      evt.ticketTypes.reduce((tSum, t) => tSum + t.soldSeats * t.price, 0),
    0
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#292A28]">
            Community Events & Gatherings
          </h1>
          <p className="text-sm text-[#77746F] mt-1">
            Discover prayer meetings, kirtans, discourses, and workshops — or host your own community event.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowCreate(true)}
          className="min-h-[44px] px-4 rounded-xl bg-[#A9563F] text-white text-xs font-semibold inline-flex items-center gap-1.5 self-start sm:self-auto hover:bg-[#934833]"
        >
          <Plus className="w-4 h-4" /> Host an Event
        </button>
      </div>

      {/* Sub-navigation tabs */}
      <div className="flex items-center gap-1 p-1 bg-white border border-[#E9DCC5] rounded-xl overflow-x-auto no-scrollbar">
        <button
          type="button"
          onClick={() => setTab('browse')}
          className={`min-h-[40px] px-4 rounded-lg text-xs font-semibold whitespace-nowrap ${
            tab === 'browse' ? 'bg-[#292A28] text-white' : 'text-[#77746F]'
          }`}
        >
          Explore Events ({events.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('tickets')}
          className={`min-h-[40px] px-4 rounded-lg text-xs font-semibold whitespace-nowrap ${
            tab === 'tickets' ? 'bg-[#292A28] text-white' : 'text-[#77746F]'
          }`}
        >
          My QR Tickets ({registrations.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('organiser')}
          className={`min-h-[40px] px-4 rounded-lg text-xs font-semibold whitespace-nowrap ${
            tab === 'organiser' ? 'bg-[#292A28] text-white' : 'text-[#77746F]'
          }`}
        >
          Organiser Dashboard ({organised.length})
        </button>
      </div>

      {/* BROWSE EVENTS */}
      {tab === 'browse' && (
        <div className="space-y-4">
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
            <button
              type="button"
              onClick={() => setReligionFilter('all')}
              className={`min-h-[38px] px-3.5 rounded-xl text-xs font-medium border whitespace-nowrap ${
                religionFilter === 'all'
                  ? 'bg-[#A9563F] text-white border-[#A9563F]'
                  : 'bg-white text-[#292A28] border-[#E9DCC5]'
              }`}
            >
              All Communities
            </button>
            {config.religions
              .filter((r) => r.id !== 'undisclosed')
              .map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setReligionFilter(r.id)}
                  className={`min-h-[38px] px-3.5 rounded-xl text-xs font-medium border whitespace-nowrap ${
                    religionFilter === r.id
                      ? 'bg-[#A9563F] text-white border-[#A9563F]'
                      : 'bg-white text-[#292A28] border-[#E9DCC5]'
                  }`}
                >
                  {r.name}
                </button>
              ))}
          </div>

          {loading ? (
            <div className="h-48 rounded-2xl bg-[#E9DCC5]/40 animate-pulse" />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {filteredEvents.map((evt) => {
                const lowestPrice = Math.min(...evt.ticketTypes.map((t) => t.price));
                const seatsLeft = evt.capacity - evt.registeredCount;
                return (
                  <div
                    key={evt.id}
                    className="bg-white border border-[#E9DCC5] rounded-2xl overflow-hidden flex flex-col justify-between"
                  >
                    <div>
                      <div className="h-44 overflow-hidden">
                        <EditorialImage
                          imageKey={evt.imageKey}
                          alt={evt.title}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="p-5">
                        <div className="text-xs text-[#77746F] mb-1.5 tabular-nums">
                          {evt.religionName} · {evt.category} · {evt.mode}
                        </div>
                        <h3 className="font-display text-2xl font-semibold text-[#292A28] leading-snug">
                          {evt.title}
                        </h3>
                        <p className="text-xs text-[#77746F] mt-2 line-clamp-2 leading-relaxed">
                          {evt.description}
                        </p>
                        <div className="mt-3 space-y-1 text-xs text-[#292A28]">
                          <p className="inline-flex items-center gap-1.5 tabular-nums">
                            <Calendar className="w-3.5 h-3.5 text-[#A9563F]" />
                            {evt.date} · {evt.startTime} – {evt.endTime}
                          </p>
                          <p className="flex items-center gap-1.5">
                            <MapPin className="w-3.5 h-3.5 text-[#A9563F] shrink-0" />
                            <span className="truncate">{evt.venue}, {evt.city}</span>
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="px-5 py-3.5 border-t border-[#E9DCC5] bg-[#FAF9F6]/60 flex items-center justify-between">
                      <div className="text-xs tabular-nums">
                        <span className="font-semibold text-[#292A28] block">
                          {lowestPrice === 0 ? 'Free Entry' : `From ₹${lowestPrice}`}
                        </span>
                        <span className="text-[#77746F]">{seatsLeft} seats available</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedEvent(evt);
                          setTicketTypeId(evt.ticketTypes[0]?.id || '');
                          setQuantity(1);
                          setRegError('');
                        }}
                        className="min-h-[44px] px-4 rounded-xl bg-[#A9563F] text-white text-xs font-semibold hover:bg-[#934833]"
                      >
                        View & Register
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* MY QR TICKETS */}
      {tab === 'tickets' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {registrations.length === 0 ? (
            <div className="col-span-full bg-white border border-[#E9DCC5] rounded-2xl p-8 text-center">
              <Ticket className="w-8 h-8 text-[#77746F] mx-auto mb-2" />
              <p className="text-sm font-semibold text-[#292A28]">
                No event registrations yet
              </p>
              <p className="text-xs text-[#77746F] mt-1">
                Register for any community event to generate an instant QR pass.
              </p>
            </div>
          ) : (
            registrations.map((reg) => (
              <div
                key={reg.id}
                className="bg-white border border-[#E9DCC5] rounded-2xl p-5 flex flex-col sm:flex-row gap-5 items-center sm:items-start"
              >
                <QRCodeDisplay value={reg.qrCodeToken} size={120} />
                <div className="flex-1 min-w-0 text-center sm:text-left">
                  <p className="text-xs font-mono-tabular text-[#A9563F] font-medium">
                    {reg.qrCodeToken}
                  </p>
                  <h3 className="text-base font-semibold text-[#292A28] mt-1">
                    {reg.eventTitle}
                  </h3>
                  <p className="text-xs text-[#77746F] mt-1 tabular-nums">
                    {reg.eventDate} · {reg.eventTime}
                  </p>
                  <p className="text-xs text-[#77746F] mt-0.5">
                    {reg.eventVenue}
                  </p>
                  <div className="mt-3 pt-3 border-t border-[#E9DCC5] flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#292A28] tabular-nums">
                      {reg.quantity} × {reg.ticketTypeName}
                    </span>
                    <span
                      className={`font-semibold ${
                        reg.checkedIn ? 'text-[#81917A]' : 'text-[#77746F]'
                      }`}
                    >
                      {reg.checkedIn ? 'Checked In' : 'Valid Pass'}
                    </span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* ORGANISER DASHBOARD */}
      {tab === 'organiser' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-[#E9DCC5] rounded-2xl p-4">
              <p className="text-xs text-[#77746F]">Created Events</p>
              <p className="text-2xl font-bold text-[#292A28] mt-1 tabular-nums">
                {organised.length}
              </p>
            </div>
            <div className="bg-white border border-[#E9DCC5] rounded-2xl p-4">
              <p className="text-xs text-[#77746F]">Total Registrations</p>
              <p className="text-2xl font-bold text-[#292A28] mt-1 tabular-nums">
                {organised.reduce((s, e) => s + e.registeredCount, 0)}
              </p>
            </div>
            <div className="bg-white border border-[#E9DCC5] rounded-2xl p-4">
              <p className="text-xs text-[#77746F]">Ticket Revenue</p>
              <p className="text-2xl font-bold text-[#292A28] mt-1 tabular-nums">
                ₹{organiserRevenue.toLocaleString('en-IN')}
              </p>
            </div>
            <div className="bg-white border border-[#E9DCC5] rounded-2xl p-4">
              <p className="text-xs text-[#77746F]">Attendance Check-ins</p>
              <p className="text-2xl font-bold text-[#81917A] mt-1 tabular-nums">
                {registrations.filter((r) => r.checkedIn).length}
              </p>
            </div>
          </div>

          {/* QR Check-In Tool */}
          <div className="bg-white border border-[#E9DCC5] rounded-2xl p-5 space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#292A28]">
              <QrCode className="w-4 h-4 text-[#A9563F]" />
              <span>Attendee QR Pass Check-In</span>
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={scanToken}
                onChange={(e) => setScanToken(e.target.value)}
                placeholder="Enter Ticket ID (e.g. MYR-TKT-EVT1-7402)"
                className="flex-1 min-h-[44px] px-4 rounded-xl border border-[#E9DCC5] bg-[#FAF9F6] text-sm font-mono-tabular"
              />
              <button
                type="button"
                onClick={() => handleCheckIn(scanToken)}
                className="min-h-[44px] px-5 rounded-xl bg-[#292A28] text-white text-xs font-semibold"
              >
                Toggle Check-In
              </button>
            </div>
            {checkInNote && (
              <p className="text-xs font-medium text-[#81917A]">{checkInNote}</p>
            )}
            {registrations.length > 0 && (
              <div className="pt-2 flex flex-wrap gap-2">
                {registrations.slice(0, 4).map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => handleCheckIn(r.qrCodeToken)}
                    className="text-xs px-3 py-1.5 rounded-lg border border-[#E9DCC5] bg-[#FAF9F6] font-mono-tabular hover:border-[#A9563F]"
                  >
                    {r.qrCodeToken} · {r.checkedIn ? 'Checked In' : 'Tap to Check In'}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Organised Event List */}
          <div className="space-y-3">
            {organised.map((evt) => (
              <div
                key={evt.id}
                className="bg-white border border-[#E9DCC5] rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div>
                  <p className="text-xs text-[#77746F] tabular-nums">
                    {evt.date} · {evt.city} · {evt.religionName}
                  </p>
                  <h3 className="text-base font-semibold text-[#292A28] mt-0.5">
                    {evt.title}
                  </h3>
                </div>
                <div className="flex items-center gap-4 text-xs tabular-nums">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#292A28]">
                    <Users className="w-4 h-4 text-[#A9563F]" />
                    {evt.registeredCount} / {evt.capacity} registered
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* EVENT REGISTRATION MODAL */}
      {selectedEvent && (
        <div
          className="fixed inset-0 z-50 bg-[#292A28]/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-[#FAF9F6] w-full max-w-xl rounded-t-3xl sm:rounded-3xl border border-[#E9DCC5] overflow-hidden max-h-[90vh] flex flex-col">
            <div className="px-5 py-3.5 bg-white border-b border-[#E9DCC5] flex items-center justify-between">
              <span className="text-sm font-semibold text-[#292A28]">
                Event Registration
              </span>
              <button
                type="button"
                onClick={() => setSelectedEvent(null)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 overflow-y-auto space-y-4">
              <h3 className="font-display text-2xl font-semibold text-[#292A28]">
                {selectedEvent.title}
              </h3>
              <p className="text-xs text-[#77746F] leading-relaxed">
                {selectedEvent.description}
              </p>
              <div className="text-xs text-[#292A28] space-y-1 bg-white border border-[#E9DCC5] rounded-xl p-3.5 tabular-nums">
                <p>Organiser: {selectedEvent.organiserName}</p>
                <p>Date: {selectedEvent.date} · {selectedEvent.startTime} – {selectedEvent.endTime}</p>
                <p>Venue: {selectedEvent.venue}, {selectedEvent.city}</p>
                <p>Guests: {selectedEvent.guests.join(', ')}</p>
              </div>

              {regError && (
                <p className="text-xs text-[#A9563F] font-medium">{regError}</p>
              )}

              <div>
                <label className="block text-xs font-semibold text-[#292A28] mb-2">
                  Select Pass Type
                </label>
                <div className="space-y-2">
                  {selectedEvent.ticketTypes.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setTicketTypeId(t.id)}
                      className={`w-full p-3.5 rounded-xl border text-left flex items-center justify-between text-xs ${
                        ticketTypeId === t.id
                          ? 'border-[#A9563F] bg-[#A9563F]/[0.05]'
                          : 'border-[#E9DCC5] bg-white'
                      }`}
                    >
                      <div>
                        <span className="font-semibold text-[#292A28] block">
                          {t.name}
                        </span>
                        <span className="text-[#77746F] tabular-nums">
                          {t.totalSeats - t.soldSeats} remaining
                        </span>
                      </div>
                      <span className="font-semibold text-[#292A28] tabular-nums">
                        {t.price === 0 ? 'Free' : `₹${t.price}`}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-[#292A28]">
                  Quantity
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    className="w-10 h-10 rounded-xl border border-[#E9DCC5] bg-white font-semibold"
                  >
                    -
                  </button>
                  <span className="w-8 text-center text-sm font-semibold tabular-nums">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.min(6, q + 1))}
                    className="w-10 h-10 rounded-xl border border-[#E9DCC5] bg-white font-semibold"
                  >
                    +
                  </button>
                </div>
              </div>

              <button
                type="button"
                disabled={registering}
                onClick={handleRegister}
                className="w-full min-h-[48px] rounded-xl bg-[#A9563F] text-white text-sm font-semibold hover:bg-[#934833]"
              >
                {registering ? 'Generating Ticket...' : 'Confirm Registration & Generate QR Pass'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* EVENT CREATION WIZARD MODAL */}
      {showCreate && (
        <div
          className="fixed inset-0 z-50 bg-[#292A28]/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleCreateEvent}
            className="bg-[#FAF9F6] w-full max-w-xl rounded-t-3xl sm:rounded-3xl border border-[#E9DCC5] max-h-[90vh] flex flex-col overflow-hidden"
          >
            <div className="px-5 py-3.5 bg-white border-b border-[#E9DCC5] flex items-center justify-between">
              <span className="text-sm font-semibold text-[#292A28]">
                Create Community Event
              </span>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4">
              <div>
                <label className="block text-xs font-semibold mb-1">Event Title</label>
                <input
                  required
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder="e.g. Interfaith Evening of Sacred Poetry"
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E9DCC5] bg-white text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Community</label>
                  <select
                    value={formReligion}
                    onChange={(e) => setFormReligion(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-xl border border-[#E9DCC5] bg-white text-sm"
                  >
                    {config.religions
                      .filter((r) => r.id !== 'undisclosed')
                      .map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.name}
                        </option>
                      ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Category</label>
                  <select
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-xl border border-[#E9DCC5] bg-white text-sm"
                  >
                    <option>Community gatherings</option>
                    <option>Prayer meetings</option>
                    <option>Festivals</option>
                    <option>Kathas and discourses</option>
                    <option>Meditation sessions</option>
                    <option>Educational programmes</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-xs font-semibold mb-1">Date</label>
                  <input
                    type="date"
                    value={formDate}
                    onChange={(e) => setFormDate(e.target.value)}
                    className="w-full min-h-[44px] px-2.5 rounded-xl border border-[#E9DCC5] bg-white text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Start</label>
                  <input
                    value={formStart}
                    onChange={(e) => setFormStart(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-xl border border-[#E9DCC5] bg-white text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">End</label>
                  <input
                    value={formEnd}
                    onChange={(e) => setFormEnd(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-xl border border-[#E9DCC5] bg-white text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Venue / Link Label</label>
                  <input
                    required
                    value={formVenue}
                    onChange={(e) => setFormVenue(e.target.value)}
                    placeholder="Community Courtyard Hall"
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E9DCC5] bg-white text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">City</label>
                  <input
                    required
                    value={formCity}
                    onChange={(e) => setFormCity(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E9DCC5] bg-white text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-xs font-semibold mb-1">Mode</label>
                  <select
                    value={formMode}
                    onChange={(e) =>
                      setFormMode(e.target.value as 'offline' | 'online' | 'hybrid')
                    }
                    className="w-full min-h-[44px] px-2.5 rounded-xl border border-[#E9DCC5] bg-white text-xs"
                  >
                    <option value="offline">Offline</option>
                    <option value="online">Online</option>
                    <option value="hybrid">Hybrid</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Capacity</label>
                  <input
                    type="number"
                    min={5}
                    value={formCapacity}
                    onChange={(e) => setFormCapacity(Number(e.target.value))}
                    className="w-full min-h-[44px] px-3 rounded-xl border border-[#E9DCC5] bg-white text-xs tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Ticket (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={formPrice}
                    onChange={(e) => setFormPrice(Number(e.target.value))}
                    className="w-full min-h-[44px] px-3 rounded-xl border border-[#E9DCC5] bg-white text-xs tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Description</label>
                <textarea
                  rows={3}
                  value={formDesc}
                  onChange={(e) => setFormDesc(e.target.value)}
                  placeholder="Share purpose, schedule, and accessibility notes..."
                  className="w-full p-3 rounded-xl border border-[#E9DCC5] bg-white text-sm"
                />
              </div>

              <button
                type="submit"
                className="w-full min-h-[48px] rounded-xl bg-[#A9563F] text-white text-sm font-semibold hover:bg-[#934833]"
              >
                Publish Event
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ACTIVE TICKET CONFIRMATION BANNER */}
      {activeTicket && tab === 'tickets' && (
        <div className="p-4 rounded-2xl bg-[#81917A]/15 border border-[#81917A]/40 flex items-center justify-between gap-3 text-xs text-[#292A28]">
          <span className="inline-flex items-center gap-2 font-medium">
            <CheckCircle2 className="w-4 h-4 text-[#81917A]" />
            Pass {activeTicket.qrCodeToken} generated for {activeTicket.eventTitle}.
          </span>
          <button
            type="button"
            onClick={() => setActiveTicket(null)}
            className="font-semibold underline"
          >
            Dismiss
          </button>
        </div>
      )}
    </div>
  );
}
