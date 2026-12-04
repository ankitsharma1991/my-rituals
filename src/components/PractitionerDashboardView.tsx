import { useEffect, useState } from 'react';
import {
  Award,
  BadgeCheck,
  Calendar,
  Check,
  IndianRupee,
  Plus,
  Star,
  X,
} from 'lucide-react';
import { api } from '../api/client';
import type {
  AppConfig,
  Booking,
  Practitioner,
  Review,
  RitualService,
} from '../types/rituals';

interface PractitionerDashboardViewProps {
  section: 'dashboard' | 'bookings' | 'calendar' | 'earnings';
  config: AppConfig;
}

export function PractitionerDashboardView({
  section,
  config,
}: PractitionerDashboardViewProps) {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<{
    practitioner: Practitioner;
    stats: {
      totalBookings: number;
      pendingBookings: number;
      upcomingAppointments: number;
      completedServices: number;
      totalEarnings: number;
      pendingSettlements: number;
      averageRating: number;
    };
    bookings: Booking[];
    services: RitualService[];
    reviews: Review[];
  } | null>(null);

  const [showAddService, setShowAddService] = useState(false);
  const [srvTitle, setSrvTitle] = useState('');
  const [srvReligion, setSrvReligion] = useState('hinduism');
  const [srvPrice, setSrvPrice] = useState(2100);
  const [srvDuration, setSrvDuration] = useState(90);
  const [srvDesc, setSrvDesc] = useState('');

  const [qualName, setQualName] = useState('');
  const [qualInst, setQualInst] = useState('');
  const [qualYear, setQualYear] = useState(2018);

  const loadDashboard = () => {
    setLoading(true);
    api
      .getPractitionerDashboard()
      .then(setData)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  const handleBookingAction = async (
    id: string,
    action: 'accept' | 'reject' | 'complete'
  ) => {
    await api.updateBookingStatus(id, { action });
    loadDashboard();
  };

  const handleCreateService = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.createPractitionerService({
      title: srvTitle,
      description: srvDesc,
      religionId: srvReligion,
      durationMinutes: srvDuration,
      basePrice: srvPrice,
      modes: ['customer_home', 'online'],
      preparationInstructions: 'Keep a clean quiet space prepared ahead of the session.',
    });
    setShowAddService(false);
    setSrvTitle('');
    setSrvDesc('');
    loadDashboard();
  };

  const handleAddQualification = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!qualName.trim() || !qualInst.trim()) return;
    await api.addPractitionerQualification({
      name: qualName,
      institution: qualInst,
      specialisation: 'Traditional Practice',
      year: qualYear,
    });
    setQualName('');
    setQualInst('');
    loadDashboard();
  };

  if (loading || !data) {
    return <div className="h-56 rounded-2xl bg-[#E9DCC5]/40 animate-pulse" />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-[#81917A] mb-1">
            <BadgeCheck className="w-4 h-4" />
            <span>Practitioner Workspace · {data.practitioner.title}</span>
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#292A28]">
            {data.practitioner.name}
          </h1>
        </div>
        <button
          type="button"
          onClick={() => setShowAddService(true)}
          className="min-h-[44px] px-4 rounded-xl bg-[#A9563F] text-white text-xs font-semibold inline-flex items-center gap-1.5 self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" /> Add Service
        </button>
      </div>

      {/* KPI Strip */}
      {(section === 'dashboard' || section === 'earnings') && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-[#E9DCC5] rounded-2xl p-4">
            <p className="text-xs text-[#77746F]">Awaiting Acceptance</p>
            <p className="text-2xl font-bold text-[#A9563F] mt-1 tabular-nums">
              {data.stats.pendingBookings}
            </p>
          </div>
          <div className="bg-white border border-[#E9DCC5] rounded-2xl p-4">
            <p className="text-xs text-[#77746F]">Upcoming Confirmed</p>
            <p className="text-2xl font-bold text-[#292A28] mt-1 tabular-nums">
              {data.stats.upcomingAppointments}
            </p>
          </div>
          <div className="bg-white border border-[#E9DCC5] rounded-2xl p-4">
            <p className="text-xs text-[#77746F]">Net Earnings</p>
            <p className="text-2xl font-bold text-[#292A28] mt-1 tabular-nums">
              ₹{data.stats.totalEarnings.toLocaleString('en-IN')}
            </p>
          </div>
          <div className="bg-white border border-[#E9DCC5] rounded-2xl p-4">
            <p className="text-xs text-[#77746F]">Average Rating</p>
            <p className="text-2xl font-bold text-[#292A28] mt-1 tabular-nums inline-flex items-center gap-1.5">
              {data.stats.averageRating.toFixed(1)}
              <Star className="w-5 h-5 fill-[#C58B46] text-[#C58B46]" />
            </p>
          </div>
        </div>
      )}

      {/* Bookings Management */}
      {(section === 'dashboard' || section === 'bookings') && (
        <section className="space-y-3">
          <h2 className="font-display text-2xl font-semibold text-[#292A28]">
            Appointment Requests & Schedule
          </h2>
          {data.bookings.length === 0 ? (
            <div className="bg-white border border-[#E9DCC5] rounded-2xl p-6 text-sm text-[#77746F]">
              No bookings assigned yet.
            </div>
          ) : (
            data.bookings.map((b) => (
              <div
                key={b.id}
                className="bg-white border border-[#E9DCC5] rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div>
                  <p className="text-xs text-[#77746F] tabular-nums">
                    {b.receiptNumber} · {b.date} at {b.timeSlot} · {b.status.replace('_', ' ')}
                  </p>
                  <h3 className="text-base font-semibold text-[#292A28] mt-0.5">
                    {b.serviceTitle} — {b.customerName}
                  </h3>
                  <p className="text-xs text-[#77746F] mt-1">
                    {b.address}
                  </p>
                  <p className="text-xs font-medium text-[#292A28] mt-1.5 tabular-nums">
                    Your Settlement: ₹{b.practitionerSettlement.toLocaleString('en-IN')} (Platform fee ₹{b.commissionAmount})
                  </p>
                </div>

                <div className="flex flex-wrap gap-2 shrink-0">
                  {b.status === 'awaiting_acceptance' && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleBookingAction(b.id, 'accept')}
                        className="min-h-[42px] px-4 rounded-xl bg-[#81917A] text-white text-xs font-semibold inline-flex items-center gap-1"
                      >
                        <Check className="w-4 h-4" /> Accept
                      </button>
                      <button
                        type="button"
                        onClick={() => handleBookingAction(b.id, 'reject')}
                        className="min-h-[42px] px-4 rounded-xl border border-[#E9DCC5] text-xs font-semibold text-[#A9563F]"
                      >
                        Decline
                      </button>
                    </>
                  )}
                  {b.status === 'confirmed' && (
                    <button
                      type="button"
                      onClick={() => handleBookingAction(b.id, 'complete')}
                      className="min-h-[42px] px-4 rounded-xl bg-[#292A28] text-white text-xs font-semibold"
                    >
                      Mark Completed
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </section>
      )}

      {/* Calendar / Availability */}
      {section === 'calendar' && (
        <section className="bg-white border border-[#E9DCC5] rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#292A28]">
            <Calendar className="w-4 h-4 text-[#A9563F]" />
            <span>Configured Availability Slots</span>
          </div>
          <div className="divide-y divide-[#E9DCC5]">
            {data.practitioner.availability.map((day) => (
              <div
                key={day.date}
                className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
              >
                <span className="font-semibold text-[#292A28] tabular-nums">
                  {day.date}
                </span>
                <span className="text-[#77746F] tabular-nums">
                  {day.slots.join(' · ')}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Earnings & Qualifications */}
      {section === 'earnings' && (
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white border border-[#E9DCC5] rounded-2xl p-5 space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#292A28]">
              <IndianRupee className="w-4 h-4 text-[#A9563F]" />
              <span>Settlement Ledger</span>
            </div>
            <p className="text-xs text-[#77746F]">
              Pending Settlement: ₹{data.stats.pendingSettlements.toLocaleString('en-IN')} · Commission Rate: {Math.round(data.practitioner.commissionRate * 100)}%
            </p>
            <div className="divide-y divide-[#E9DCC5]">
              {data.bookings
                .filter((b) => b.paymentStatus === 'paid')
                .map((b) => (
                  <div
                    key={b.id}
                    className="py-2.5 flex items-center justify-between text-xs"
                  >
                    <div>
                      <p className="font-semibold text-[#292A28]">
                        {b.serviceTitle}
                      </p>
                      <p className="text-[#77746F] tabular-nums">
                        {b.receiptNumber} · {b.date}
                      </p>
                    </div>
                    <span className="font-semibold text-[#292A28] tabular-nums">
                      ₹{b.practitionerSettlement.toLocaleString('en-IN')}
                    </span>
                  </div>
                ))}
            </div>
          </div>

          <div className="bg-white border border-[#E9DCC5] rounded-2xl p-5 space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#292A28]">
              <Award className="w-4 h-4 text-[#C58B46]" />
              <span>Qualifications & Document Verification</span>
            </div>
            <div className="space-y-2">
              {data.practitioner.qualifications.map((q) => (
                <div
                  key={q.id}
                  className="p-3 rounded-xl bg-[#FAF9F6] border border-[#E9DCC5] flex items-center justify-between text-xs"
                >
                  <div>
                    <p className="font-semibold text-[#292A28]">{q.name}</p>
                    <p className="text-[#77746F]">{q.institution} · {q.year}</p>
                  </div>
                  <span
                    className={`font-semibold ${
                      q.verified ? 'text-[#81917A]' : 'text-[#C58B46]'
                    }`}
                  >
                    {q.verified ? 'Verified' : 'In Review'}
                  </span>
                </div>
              ))}
            </div>
            <form onSubmit={handleAddQualification} className="pt-2 space-y-2 border-t border-[#E9DCC5]">
              <input
                value={qualName}
                onChange={(e) => setQualName(e.target.value)}
                placeholder="Qualification title"
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#E9DCC5] bg-[#FAF9F6] text-xs"
              />
              <div className="grid grid-cols-3 gap-2">
                <input
                  value={qualInst}
                  onChange={(e) => setQualInst(e.target.value)}
                  placeholder="Institution"
                  className="col-span-2 min-h-[42px] px-3 rounded-xl border border-[#E9DCC5] bg-[#FAF9F6] text-xs"
                />
                <input
                  type="number"
                  value={qualYear}
                  onChange={(e) => setQualYear(Number(e.target.value))}
                  className="min-h-[42px] px-3 rounded-xl border border-[#E9DCC5] bg-[#FAF9F6] text-xs tabular-nums"
                />
              </div>
              <button
                type="submit"
                className="w-full min-h-[42px] rounded-xl bg-[#292A28] text-white text-xs font-semibold"
              >
                Submit Qualification for Verification
              </button>
            </form>
          </div>
        </section>
      )}

      {/* Services List */}
      {section === 'dashboard' && (
        <section className="space-y-3">
          <h2 className="font-display text-2xl font-semibold text-[#292A28]">
            Your Active Services ({data.services.length})
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {data.services.map((s) => (
              <div
                key={s.id}
                className="bg-white border border-[#E9DCC5] rounded-2xl p-4 flex items-center justify-between gap-3"
              >
                <div>
                  <p className="text-xs text-[#77746F]">
                    {s.religionName} · {s.durationMinutes} mins
                  </p>
                  <p className="text-sm font-semibold text-[#292A28] mt-0.5">
                    {s.title}
                  </p>
                </div>
                <span className="text-sm font-semibold text-[#292A28] tabular-nums">
                  ₹{s.basePrice.toLocaleString('en-IN')}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Add Service Modal */}
      {showAddService && (
        <div
          className="fixed inset-0 z-50 bg-[#292A28]/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleCreateService}
            className="bg-[#FAF9F6] w-full max-w-lg rounded-t-3xl sm:rounded-3xl border border-[#E9DCC5] overflow-hidden"
          >
            <div className="px-5 py-3.5 bg-white border-b border-[#E9DCC5] flex items-center justify-between">
              <span className="text-sm font-semibold text-[#292A28]">
                Add New Service
              </span>
              <button
                type="button"
                onClick={() => setShowAddService(false)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-3.5">
              <input
                required
                value={srvTitle}
                onChange={(e) => setSrvTitle(e.target.value)}
                placeholder="Service Name (e.g. Namakaran Blessing)"
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E9DCC5] bg-white text-sm"
              />
              <select
                value={srvReligion}
                onChange={(e) => setSrvReligion(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E9DCC5] bg-white text-sm"
              >
                {config.religions
                  .filter((r) => r.id !== 'undisclosed')
                  .map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
              </select>
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="number"
                  min={100}
                  value={srvPrice}
                  onChange={(e) => setSrvPrice(Number(e.target.value))}
                  placeholder="Price (₹)"
                  className="min-h-[44px] px-3.5 rounded-xl border border-[#E9DCC5] bg-white text-sm tabular-nums"
                />
                <input
                  type="number"
                  min={15}
                  value={srvDuration}
                  onChange={(e) => setSrvDuration(Number(e.target.value))}
                  placeholder="Duration (mins)"
                  className="min-h-[44px] px-3.5 rounded-xl border border-[#E9DCC5] bg-white text-sm tabular-nums"
                />
              </div>
              <textarea
                rows={3}
                value={srvDesc}
                onChange={(e) => setSrvDesc(e.target.value)}
                placeholder="Brief description of what the ceremony or session includes..."
                className="w-full p-3.5 rounded-xl border border-[#E9DCC5] bg-white text-sm"
              />
              <button
                type="submit"
                className="w-full min-h-[48px] rounded-xl bg-[#A9563F] text-white text-sm font-semibold"
              >
                Save Service
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
