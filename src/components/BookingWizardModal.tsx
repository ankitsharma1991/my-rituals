import { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardList,
  CreditCard,
  Printer,
  ShieldCheck,
  Tag,
  X,
} from 'lucide-react';
import { api } from '../api/client';
import type {
  Booking,
  BookingMode,
  ChecklistTemplate,
  RitualService,
  UserProfile,
} from '../types/rituals';

interface BookingWizardModalProps {
  service: RitualService;
  user: UserProfile;
  onClose: () => void;
  onBookingCompleted: (booking: Booking) => void;
}

const MODE_LABELS: Record<BookingMode, string> = {
  customer_home: "At Customer's Home",
  venue: 'At a Venue / Hall',
  practitioner_location: "At Practitioner's Location",
  online: 'Online Video Session',
};

export function BookingWizardModal({
  service,
  user,
  onClose,
  onBookingCompleted,
}: BookingWizardModalProps) {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [mode, setMode] = useState<BookingMode>(service.modes[0] || 'customer_home');
  const [availability, setAvailability] = useState<
    { date: string; slots: { time: string; available: boolean }[] }[]
  >([]);
  const [selectedDate, setSelectedDate] = useState('');
  const [selectedSlot, setSelectedSlot] = useState('');
  const [selectedAddress, setSelectedAddress] = useState(
    user.addresses[0]
      ? `${user.addresses[0].line1}, ${user.addresses[0].city} ${user.addresses[0].pinCode}`
      : `${user.city} ${user.pinCode}`
  );
  const [forFamilyId, setForFamilyId] = useState('');
  const [notes, setNotes] = useState('');
  const [couponCode, setCouponCode] = useState('');
  const [quote, setQuote] = useState<{
    baseAmount: number;
    modeFee: number;
    discountAmount: number;
    appliedCoupon?: string;
    totalAmount: number;
    couponValid: boolean;
  }>({
    baseAmount: service.basePrice,
    modeFee: 0,
    discountAmount: 0,
    totalAmount: service.basePrice,
    couponValid: true,
  });

  const [checklist, setChecklist] = useState<ChecklistTemplate | null>(null);
  const [draftBooking, setDraftBooking] = useState<Booking | null>(null);
  const [paymentMethod, setPaymentMethod] = useState('UPI');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    api.getPractitionerDetail(service.practitionerId).then((res) => {
      setAvailability(res.availability);
      const firstAvailDay = res.availability.find((d) =>
        d.slots.some((s) => s.available)
      );
      if (firstAvailDay) {
        setSelectedDate(firstAvailDay.date);
        const firstSlot = firstAvailDay.slots.find((s) => s.available);
        if (firstSlot) setSelectedSlot(firstSlot.time);
      }
    });
    api.getChecklists().then((res) => {
      const found =
        res.checklists.find((c) => c.id === service.checklistId) ||
        res.checklists.find((c) => c.religionId === service.religionId) ||
        null;
      setChecklist(found);
    });
  }, [service.id, service.practitionerId, service.checklistId, service.religionId]);

  const refreshQuote = async (codeOverride?: string, modeOverride?: BookingMode) => {
    const code = codeOverride !== undefined ? codeOverride : couponCode;
    const m = modeOverride || mode;
    const res = await api.quoteBooking({
      serviceId: service.id,
      mode: m,
      couponCode: code.trim() || undefined,
    });
    setQuote(res);
  };

  useEffect(() => {
    refreshQuote(couponCode, mode).catch(() => {});
  }, [mode]);

  const handleProceedToPayment = async () => {
    setError('');
    if (!selectedDate || !selectedSlot) {
      setError('Please pick an available date and time slot.');
      return;
    }
    setBusy(true);
    try {
      const res = await api.createBooking({
        serviceId: service.id,
        mode,
        address: selectedAddress,
        date: selectedDate,
        timeSlot: selectedSlot,
        notes,
        couponCode: quote.appliedCoupon,
        forFamilyMemberId: forFamilyId || undefined,
      });
      setDraftBooking(res.booking);
      setStep(3);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to lock slot.');
    } finally {
      setBusy(false);
    }
  };

  const handlePayment = async (simulateOutcome: 'success' | 'failure') => {
    if (!draftBooking) return;
    setError('');
    setBusy(true);
    try {
      const res = await api.payBooking(draftBooking.id, {
        paymentMethod,
        simulateOutcome,
      });
      setDraftBooking(res.booking);
      onBookingCompleted(res.booking);
      setStep(4);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Payment could not be completed.');
    } finally {
      setBusy(false);
    }
  };

  const activeDaySlots =
    availability.find((d) => d.date === selectedDate)?.slots || [];

  return (
    <div
      className="fixed inset-0 z-50 bg-[#292A28]/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Service Booking"
    >
      <div className="bg-[#FAF9F6] w-full max-w-2xl max-h-[92vh] rounded-t-3xl sm:rounded-3xl border border-[#E9DCC5] flex flex-col overflow-hidden">
        <div className="px-5 py-3.5 bg-white border-b border-[#E9DCC5] flex items-center justify-between">
          <div>
            <p className="text-xs text-[#77746F] tabular-nums">
              Step {step} of 4 · {service.religionName}
            </p>
            <h2 className="text-base font-semibold text-[#292A28] truncate">
              {service.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close booking flow"
            className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center hover:bg-[#FAF9F6]"
          >
            <X className="w-5 h-5 text-[#292A28]" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
          {error && (
            <div className="p-3.5 rounded-2xl bg-[#A9563F]/10 border border-[#A9563F]/30 flex items-start gap-2.5 text-xs text-[#A9563F] font-medium">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* STEP 1: MODE, SLOT, LOCATION */}
          {step === 1 && (
            <div className="space-y-5">
              <div>
                <label className="block text-sm font-semibold text-[#292A28] mb-2">
                  Select Service Mode
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {service.modes.map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setMode(m)}
                      className={`min-h-[48px] px-4 py-2.5 rounded-xl border text-left text-xs font-semibold transition-colors ${
                        mode === m
                          ? 'border-[#A9563F] bg-[#A9563F]/[0.06] text-[#A9563F]'
                          : 'border-[#E9DCC5] bg-white text-[#292A28]'
                      }`}
                    >
                      {MODE_LABELS[m]}
                      {m === 'venue' && ' (+₹400 travel)'}
                    </button>
                  ))}
                </div>
              </div>

              {/* Date & Slot */}
              <div className="bg-white border border-[#E9DCC5] rounded-2xl p-4 space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-[#292A28] mb-2">
                    Select Date
                  </label>
                  <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
                    {availability.map((day) => (
                      <button
                        key={day.date}
                        type="button"
                        onClick={() => {
                          setSelectedDate(day.date);
                          const first = day.slots.find((s) => s.available);
                          setSelectedSlot(first ? first.time : '');
                        }}
                        className={`min-h-[44px] px-4 rounded-xl border text-xs font-semibold tabular-nums whitespace-nowrap shrink-0 ${
                          selectedDate === day.date
                            ? 'bg-[#292A28] text-white border-[#292A28]'
                            : 'bg-[#FAF9F6] text-[#292A28] border-[#E9DCC5]'
                        }`}
                      >
                        {day.date}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-[#292A28] mb-2">
                    Available Time Slots
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {activeDaySlots.map((slot) => (
                      <button
                        key={slot.time}
                        type="button"
                        disabled={!slot.available}
                        onClick={() => setSelectedSlot(slot.time)}
                        className={`min-h-[44px] px-4 rounded-xl border text-xs font-semibold tabular-nums ${
                          !slot.available
                            ? 'bg-[#E9DCC5]/40 text-[#77746F] border-[#E9DCC5] line-through cursor-not-allowed'
                            : selectedSlot === slot.time
                            ? 'bg-[#A9563F] text-white border-[#A9563F]'
                            : 'bg-[#FAF9F6] text-[#292A28] border-[#E9DCC5] hover:border-[#A9563F]'
                        }`}
                      >
                        {slot.time}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {mode !== 'online' && mode !== 'practitioner_location' && (
                <div>
                  <label className="block text-sm font-semibold text-[#292A28] mb-1.5">
                    Service Address
                  </label>
                  {user.addresses.length > 0 && (
                    <div className="flex flex-wrap gap-2 mb-2">
                      {user.addresses.map((addr) => {
                        const full = `${addr.line1}, ${addr.city} ${addr.pinCode}`;
                        return (
                          <button
                            key={addr.id}
                            type="button"
                            onClick={() => setSelectedAddress(full)}
                            className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-medium border ${
                              selectedAddress === full
                                ? 'bg-[#292A28] text-white border-[#292A28]'
                                : 'bg-white text-[#292A28] border-[#E9DCC5]'
                            }`}
                          >
                            {addr.label}
                          </button>
                        );
                      })}
                    </div>
                  )}
                  <input
                    type="text"
                    value={selectedAddress}
                    onChange={(e) => setSelectedAddress(e.target.value)}
                    placeholder="House / Flat number, street, city, PIN"
                    className="w-full min-h-[46px] px-4 rounded-xl border border-[#E9DCC5] bg-white text-sm"
                  />
                </div>
              )}

              {user.familyMembers.length > 0 && (
                <div>
                  <label className="block text-sm font-semibold text-[#292A28] mb-1.5">
                    Booking For (Optional Family Member)
                  </label>
                  <select
                    value={forFamilyId}
                    onChange={(e) => setForFamilyId(e.target.value)}
                    className="w-full min-h-[46px] px-4 rounded-xl border border-[#E9DCC5] bg-white text-sm"
                  >
                    <option value="">Myself ({user.name})</option>
                    {user.familyMembers.map((fm) => (
                      <option key={fm.id} value={fm.id}>
                        {fm.name} ({fm.relation})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-sm font-semibold text-[#292A28] mb-1.5">
                  Notes for {service.practitionerName}
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Language preferences, senior seating notes, or family context..."
                  className="w-full p-3.5 rounded-xl border border-[#E9DCC5] bg-white text-sm"
                />
              </div>
            </div>
          )}

          {/* STEP 2: CHECKLIST REVIEW & COUPON */}
          {step === 2 && (
            <div className="space-y-5">
              <div className="bg-white border border-[#E9DCC5] rounded-2xl p-4 space-y-2">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#292A28]">
                  <ClipboardList className="w-4 h-4 text-[#A9563F]" />
                  <span>Preparation Guidance</span>
                </div>
                <p className="text-xs text-[#77746F] leading-relaxed">
                  {service.preparationInstructions}
                </p>
                {checklist && (
                  <div className="pt-2 border-t border-[#E9DCC5] space-y-1.5">
                    <p className="text-xs font-semibold text-[#292A28]">
                      {checklist.title} ({checklist.items.length} items)
                    </p>
                    {checklist.items.slice(0, 4).map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between text-xs text-[#77746F]"
                      >
                        <span>
                          {item.name} {item.mandatory ? '(Required)' : '(Optional)'}
                        </span>
                        <span className="tabular-nums">
                          {item.quantity} {item.unit}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Coupon */}
              <div className="bg-white border border-[#E9DCC5] rounded-2xl p-4 space-y-2.5">
                <label className="text-xs font-semibold text-[#292A28] flex items-center gap-1.5">
                  <Tag className="w-3.5 h-3.5 text-[#C58B46]" />
                  Apply Courtesy Coupon (Try BLESSING10 or WELCOME250)
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={couponCode}
                    onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                    placeholder="Enter coupon code"
                    className="flex-1 min-h-[44px] px-3.5 rounded-xl border border-[#E9DCC5] bg-[#FAF9F6] text-sm font-mono-tabular"
                  />
                  <button
                    type="button"
                    onClick={() => refreshQuote(couponCode, mode)}
                    className="min-h-[44px] px-4 rounded-xl bg-[#292A28] text-white text-xs font-semibold"
                  >
                    Apply
                  </button>
                </div>
                {couponCode && !quote.couponValid && (
                  <p className="text-xs text-[#A9563F]">
                    Code not applicable for this amount.
                  </p>
                )}
                {quote.appliedCoupon && (
                  <p className="text-xs text-[#81917A] font-medium">
                    Applied {quote.appliedCoupon} — saving ₹{quote.discountAmount}
                  </p>
                )}
              </div>

              {/* Authoritative Price Summary */}
              <div className="bg-white border border-[#E9DCC5] rounded-2xl p-4 space-y-2 text-sm">
                <div className="flex justify-between text-[#77746F]">
                  <span>Service Dakshina / Fee</span>
                  <span className="tabular-nums">₹{quote.baseAmount.toLocaleString('en-IN')}</span>
                </div>
                {quote.modeFee > 0 && (
                  <div className="flex justify-between text-[#77746F]">
                    <span>Venue Travel Allowance</span>
                    <span className="tabular-nums">₹{quote.modeFee.toLocaleString('en-IN')}</span>
                  </div>
                )}
                {quote.discountAmount > 0 && (
                  <div className="flex justify-between text-[#81917A]">
                    <span>Coupon Savings</span>
                    <span className="tabular-nums">-₹{quote.discountAmount.toLocaleString('en-IN')}</span>
                  </div>
                )}
                <div className="flex justify-between font-semibold text-[#292A28] pt-2 border-t border-[#E9DCC5] text-base">
                  <span>Total Payable</span>
                  <span className="tabular-nums">₹{quote.totalAmount.toLocaleString('en-IN')}</span>
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: RAZORPAY PAYMENT VERIFICATION */}
          {step === 3 && draftBooking && (
            <div className="space-y-5">
              <div className="bg-white border border-[#E9DCC5] rounded-2xl p-5">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs text-[#77746F] font-mono-tabular">
                    Ref: {draftBooking.receiptNumber}
                  </span>
                  <span className="text-lg font-semibold text-[#292A28] tabular-nums">
                    ₹{draftBooking.totalAmount.toLocaleString('en-IN')}
                  </span>
                </div>
                <p className="text-xs text-[#77746F] mb-4">
                  Slot locked for {draftBooking.date} at {draftBooking.timeSlot}. Choose your Indian payment method below:
                </p>

                <div className="grid grid-cols-2 gap-2.5">
                  {['UPI', 'Debit Card', 'Credit Card', 'Net Banking'].map((pm) => (
                    <button
                      key={pm}
                      type="button"
                      onClick={() => setPaymentMethod(pm)}
                      className={`min-h-[48px] px-4 rounded-xl border text-xs font-semibold flex items-center gap-2 ${
                        paymentMethod === pm
                          ? 'border-[#A9563F] bg-[#A9563F]/[0.06] text-[#A9563F]'
                          : 'border-[#E9DCC5] bg-[#FAF9F6] text-[#292A28]'
                      }`}
                    >
                      <CreditCard className="w-4 h-4" />
                      <span>{pm}</span>
                    </button>
                  ))}
                </div>

                <div className="mt-4 p-3 rounded-xl bg-[#FAF9F6] border border-[#E9DCC5] flex items-center gap-2.5 text-xs text-[#77746F]">
                  <ShieldCheck className="w-4 h-4 text-[#81917A] shrink-0" />
                  <span>
                    Backend-verified checkout. Card details and UPI PIN are never stored by MY RITUALS.
                  </span>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-3">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handlePayment('success')}
                  className="flex-1 min-h-[48px] px-5 rounded-xl bg-[#A9563F] text-white text-sm font-semibold hover:bg-[#934833] disabled:opacity-40"
                >
                  {busy ? 'Verifying Payment...' : `Pay ₹${draftBooking.totalAmount.toLocaleString('en-IN')} via ${paymentMethod}`}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handlePayment('failure')}
                  className="min-h-[48px] px-4 rounded-xl border border-[#E9DCC5] bg-white text-xs font-medium text-[#77746F] hover:text-[#292A28]"
                >
                  Test Failure & Retry
                </button>
              </div>
            </div>
          )}

          {/* STEP 4: CONFIRMATION RECEIPT */}
          {step === 4 && draftBooking && (
            <div className="bg-white border border-[#E9DCC5] rounded-2xl p-6 space-y-4">
              <div className="flex items-center gap-3">
                <CheckCircle2 className="w-8 h-8 text-[#81917A] shrink-0" />
                <div>
                  <h3 className="font-display text-2xl font-semibold text-[#292A28]">
                    Booking Payment Verified
                  </h3>
                  <p className="text-xs text-[#77746F]">
                    Receipt {draftBooking.receiptNumber} · Awaiting practitioner acceptance
                  </p>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-[#FAF9F6] border border-[#E9DCC5] space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-[#77746F]">Service</span>
                  <span className="font-semibold text-[#292A28]">{draftBooking.serviceTitle}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#77746F]">Practitioner</span>
                  <span className="font-semibold text-[#292A28]">{draftBooking.practitionerName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#77746F]">Date & Time</span>
                  <span className="font-semibold text-[#292A28] tabular-nums">
                    {draftBooking.date} · {draftBooking.timeSlot}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#77746F]">Transaction ID</span>
                  <span className="font-mono-tabular text-[#292A28]">{draftBooking.transactionId}</span>
                </div>
                <div className="flex justify-between pt-2 border-t border-[#E9DCC5]">
                  <span className="font-semibold text-[#292A28]">Total Paid</span>
                  <span className="font-semibold text-[#292A28] tabular-nums">
                    ₹{draftBooking.totalAmount.toLocaleString('en-IN')}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="min-h-[44px] px-4 rounded-xl border border-[#E9DCC5] bg-[#FAF9F6] text-xs font-semibold text-[#292A28] inline-flex items-center gap-2"
                >
                  <Printer className="w-4 h-4" /> Print Receipt
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 min-h-[44px] px-5 rounded-xl bg-[#292A28] text-white text-xs font-semibold"
                >
                  Done
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer Controls for Steps 1 & 2 */}
        {step < 3 && (
          <div className="px-5 py-3.5 bg-white border-t border-[#E9DCC5] flex items-center justify-between gap-3">
            {step === 2 ? (
              <button
                type="button"
                onClick={() => setStep(1)}
                className="min-h-[46px] px-4 rounded-xl border border-[#E9DCC5] text-sm font-medium text-[#292A28]"
              >
                Back
              </button>
            ) : (
              <span className="text-sm font-semibold text-[#292A28] tabular-nums">
                ₹{quote.totalAmount.toLocaleString('en-IN')}
              </span>
            )}

            {step === 1 ? (
              <button
                type="button"
                onClick={() => {
                  refreshQuote(couponCode, mode);
                  setStep(2);
                }}
                className="min-h-[46px] px-6 rounded-xl bg-[#A9563F] text-white text-sm font-semibold hover:bg-[#934833]"
              >
                Review & Checklists
              </button>
            ) : (
              <button
                type="button"
                disabled={busy}
                onClick={handleProceedToPayment}
                className="min-h-[46px] px-6 rounded-xl bg-[#A9563F] text-white text-sm font-semibold hover:bg-[#934833] disabled:opacity-40"
              >
                {busy ? 'Reserving Slot...' : 'Proceed to Payment'}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
