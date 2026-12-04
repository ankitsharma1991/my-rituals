import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Globe,
  LogIn,
  MapPin,
  ShieldCheck,
  Smartphone,
  UserPlus,
} from 'lucide-react';
import { api, setStoredUserId } from '../api/client';
import { signInWithGooglePopup } from '../firebase';
import type { AppConfig, UserProfile, UserRole } from '../types/rituals';
import { BrandMark, EditorialImage } from './BrandMark';

interface OnboardingFlowProps {
  config: AppConfig;
  onComplete: (user: UserProfile) => void;
  onQuickDemoLogin?: () => void;
}

const SPLASH_SLIDES = [
  {
    index: 0,
    eyebrow: 'Your Traditions · Your Beliefs · Your Moments',
    title: 'Welcome to MY RITUALS',
    body: 'An inclusive home for every faith, household, and milestone across India—designed with respect, clarity, and calm.',
    imageKey: 'courtyard',
    imageAlt: 'Sunlit serene stone courtyard with brass lamp vessel',
    highlights: [
      'Supports Hinduism, Islam, Sikhism, Christianity, Buddhism, Jainism, Zoroastrianism & Interfaith traditions',
      'Senior-friendly typography and simple navigation',
    ],
  },
  {
    index: 1,
    eyebrow: 'Verified Guidance',
    title: 'Discover Trusted Practitioners & Services',
    body: 'Connect directly with verified Acharyas, Imams, Granthis, Pastors, Bhantes, Vidhikaraks, and Mobeds for home ceremonies or online prayer.',
    imageKey: 'scholar_one',
    imageAlt: 'Respectful portrait of a senior scholar in a quiet wooden study',
    highlights: [
      'Transparent Dakshina & fee breakdown with real-time slot availability',
      'Verified qualifications, multi-language filters, and private 1-to-1 chat',
    ],
  },
  {
    index: 2,
    eyebrow: 'Community & Preparation',
    title: 'Events, Learning & Preparation Checklists',
    body: 'Attend neighbourhood gatherings with QR passes, enrol in scripture or language courses, and prepare effortlessly with tradition-specific checklists.',
    imageKey: 'gathering',
    imageAlt: 'Peaceful evening community gathering lit by brass lanterns',
    highlights: [
      'Multi-community calendars with regional observances & family reminders',
      'Privacy-first personalisation — explore all communities freely anytime',
    ],
  },
] as const;

const ROLE_CARDS: { id: UserRole; title: string; subtitle: string }[] = [
  {
    id: 'customer',
    title: 'Explore and book services',
    subtitle: 'Discover practitioners, reserve ceremonies, attend gatherings, and prepare checklists.',
  },
  {
    id: 'practitioner',
    title: 'I am a religious practitioner',
    subtitle: 'Offer verified services, manage appointments, share checklists, and track settlements.',
  },
  {
    id: 'instructor',
    title: 'Teach or offer learning programmes',
    subtitle: 'Publish structured courses, conduct live cohorts, and issue certificates.',
  },
  {
    id: 'organiser',
    title: 'Organise community events',
    subtitle: 'Host gatherings, issue QR tickets, and manage attendee check-in.',
  },
];

// Flow stages:
// 'splash_0' -> 'splash_1' -> 'splash_2' -> 'login' -> (if new user) 'roles' -> 'religion' -> 'language' -> 'location'
type FlowStage =
  | 'splash_0'
  | 'splash_1'
  | 'splash_2'
  | 'login'
  | 'roles'
  | 'religion'
  | 'language'
  | 'location';

export function OnboardingFlow({
  config,
  onComplete,
  onQuickDemoLogin,
}: OnboardingFlowProps) {
  const [stage, setStage] = useState<FlowStage>('splash_0');
  const [authMode, setAuthMode] = useState<'signin' | 'register'>('signin');

  // Login / Register fields
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpHint, setOtpHint] = useState('');
  const [otpCode, setOtpCode] = useState('');

  // Registration follow-up fields
  const [roles, setRoles] = useState<UserRole[]>(['customer']);
  const [selectedReligions, setSelectedReligions] = useState<string[]>([]);
  const [selectedTraditions, setSelectedTraditions] = useState<string[]>([]);
  const [consentGranted, setConsentGranted] = useState(true);
  const [language, setLanguage] = useState('en');
  const [city, setCity] = useState('Bengaluru');
  const [pinCode, setPinCode] = useState('560038');

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const splashIndex =
    stage === 'splash_0' ? 0 : stage === 'splash_1' ? 1 : stage === 'splash_2' ? 2 : -1;

  const toggleRole = (role: UserRole) => {
    setRoles((prev) =>
      prev.includes(role)
        ? prev.length > 1
          ? prev.filter((r) => r !== role)
          : prev
        : [...prev, role]
    );
  };

  const toggleReligion = (id: string) => {
    if (id === 'undisclosed') {
      setSelectedReligions(['undisclosed']);
      setSelectedTraditions([]);
      return;
    }
    setSelectedReligions((prev) => {
      const cleaned = prev.filter((r) => r !== 'undisclosed');
      return cleaned.includes(id)
        ? cleaned.filter((r) => r !== id)
        : [...cleaned, id];
    });
  };

  const toggleTradition = (id: string) => {
    setSelectedTraditions((prev) =>
      prev.includes(id) ? prev.filter((t) => t !== id) : [...prev, id]
    );
  };

  const handleSendOtp = async () => {
    setError('');
    setBusy(true);
    try {
      const res = await api.sendOtp(phone);
      setOtpSent(true);
      setOtpHint(res.demoOtpHint);
      setOtpCode(res.demoOtpHint);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to send OTP.');
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (authMode === 'register' && !fullName.trim()) {
      setError('Please enter your full name to register.');
      return;
    }
    setBusy(true);
    try {
      const res = await api.verifyOtp({
        phone,
        code: otpCode,
        name: fullName,
        email,
        roles,
      });
      setStoredUserId(res.user.id);
      if (res.user.onboardingComplete) {
        onComplete(res.user);
      } else {
        setStage('roles');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleAuth = async () => {
    setError('');
    setBusy(true);
    try {
      const fbResult = await signInWithGooglePopup();
      const res = await api.googleAuth({
        idToken: fbResult.idToken,
        roles,
      });
      setStoredUserId(res.user.id);
      if (res.user.onboardingComplete) {
        onComplete(res.user);
      } else {
        setStage('roles');
      }
    } catch (err: unknown) {
      const code =
        typeof err === 'object' && err && 'code' in err
          ? String((err as { code?: string }).code)
          : '';
      if (code === 'auth/popup-closed-by-user') {
        setError('Google sign-in popup was closed before completing.');
      } else if (code === 'auth/popup-blocked') {
        setError('Please allow popups in your browser to sign in with Google.');
      } else {
        setError(
          err instanceof Error ? err.message : 'Google sign-in could not be completed.'
        );
      }
    } finally {
      setBusy(false);
    }
  };

  const handleFinishRegistration = async () => {
    setError('');
    setBusy(true);
    try {
      const relList =
        selectedReligions.length > 0 ? selectedReligions : ['undisclosed'];
      const res = await api.updatePreferences({
        selectedReligions: relList,
        selectedTraditions,
        preferredLanguage: language,
        city,
        pinCode,
        roles,
        onboardingComplete: true,
        consentNote: consentGranted
          ? `Community personalisation consent recorded (${relList.join(', ')})`
          : 'Exploring all communities without saved religion preference',
      });
      onComplete(res.user);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save preferences.');
    } finally {
      setBusy(false);
    }
  };

  const activeReligionConfigs = config.religions.filter(
    (r) => selectedReligions.includes(r.id) && r.traditions.length > 0
  );

  // =========================================================================
  // 3-SCREEN SPLASH SEQUENCE
  // =========================================================================
  const slide =
    splashIndex === 0
      ? SPLASH_SLIDES[0]
      : splashIndex === 1
      ? SPLASH_SLIDES[1]
      : splashIndex === 2
      ? SPLASH_SLIDES[2]
      : null;

  if (slide) {
    const isLastSplash = splashIndex === 2;

    return (
      <div className="min-h-screen bg-[#FAF9F6] text-[#292A28] flex flex-col">
        {/* Compact Splash Header */}
        <header className="w-full px-4 sm:px-6 h-16 flex items-center justify-between max-w-5xl mx-auto">
          <div className="flex items-center gap-2.5">
            <BrandMark className="w-8 h-8" />
            <span className="font-display text-xl font-semibold tracking-tight text-[#292A28]">
              MY RITUALS
            </span>
          </div>
          <button
            type="button"
            onClick={() => setStage('login')}
            className="min-h-[44px] px-4 text-sm font-semibold text-[#77746F] hover:text-[#A9563F] whitespace-nowrap"
          >
            Skip
          </button>
        </header>

        {/* Splash Content */}
        <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 pb-8 pt-2 flex flex-col justify-between gap-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch flex-1">
            <div className="lg:col-span-6 rounded-3xl overflow-hidden border border-[#E9DCC5] bg-white min-h-[260px] sm:min-h-[340px]">
              <EditorialImage
                imageKey={slide.imageKey}
                alt={slide.imageAlt}
                className="w-full h-full object-cover"
              />
            </div>

            <div className="lg:col-span-6 bg-white border border-[#E9DCC5] rounded-3xl p-6 sm:p-8 flex flex-col justify-between">
              <div>
                <p className="text-xs font-medium text-[#A9563F] mb-2 tabular-nums">
                  0{splashIndex + 1} of 03 · {slide.eyebrow}
                </p>
                <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#292A28] leading-tight mb-4 [text-wrap:balance]">
                  {slide.title}
                </h1>
                <p className="text-[15px] leading-relaxed text-[#77746F] mb-6">
                  {slide.body}
                </p>

                <ul className="space-y-3 text-sm text-[#292A28]">
                  {slide.highlights.map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <Check className="w-4 h-4 text-[#81917A] shrink-0 mt-1" />
                      <span className="leading-relaxed">{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Splash Progress & Controls */}
              <div className="pt-6 mt-6 border-t border-[#E9DCC5] flex items-center justify-between gap-4">
                <div className="flex items-center gap-2" aria-label={`Splash screen ${splashIndex + 1} of 3`}>
                  {[0, 1, 2].map((i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() =>
                        setStage((`splash_${i}`) as FlowStage)
                      }
                      aria-label={`Go to splash screen ${i + 1}`}
                      className={`h-2.5 rounded-full transition-all ${
                        i === splashIndex
                          ? 'w-8 bg-[#A9563F]'
                          : 'w-2.5 bg-[#E9DCC5] hover:bg-[#C58B46]'
                      }`}
                    />
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  {splashIndex > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        setStage((`splash_${splashIndex - 1}`) as FlowStage)
                      }
                      className="min-h-[48px] px-4 rounded-xl border border-[#E9DCC5] bg-[#FAF9F6] text-sm font-medium text-[#292A28]"
                    >
                      Back
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      if (isLastSplash) {
                        setStage('login');
                      } else {
                        setStage((`splash_${splashIndex + 1}`) as FlowStage);
                      }
                    }}
                    className="min-h-[48px] px-6 rounded-xl bg-[#A9563F] text-white text-sm font-semibold hover:bg-[#934833] transition-colors inline-flex items-center gap-2 whitespace-nowrap"
                  >
                    {isLastSplash ? 'Continue to Login' : 'Next'}
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </main>
      </div>
    );
  }

  // =========================================================================
  // LOGIN & REGISTRATION HEADER WRAPPER
  // =========================================================================
  return (
    <div className="min-h-screen bg-[#FAF9F6] text-[#292A28] flex flex-col">
      <header className="w-full border-b border-[#E9DCC5] bg-white/90 backdrop-blur-md">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <BrandMark className="w-8 h-8" />
            <span className="font-display text-xl font-semibold tracking-tight text-[#292A28]">
              MY RITUALS
            </span>
          </div>
          {stage === 'login' && (
            <button
              type="button"
              onClick={() => setStage('splash_0')}
              className="min-h-[44px] px-3 text-xs font-medium text-[#77746F] hover:text-[#292A28]"
            >
              Replay Intro
            </button>
          )}
        </div>
      </header>

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-10">
        {error && (
          <div
            role="alert"
            className="mb-6 p-4 rounded-2xl bg-[#A9563F]/10 border border-[#A9563F]/30 text-sm text-[#A9563F] font-medium"
          >
            {error}
          </div>
        )}

        {/* STAGE: LOGIN / SIGN IN SCREEN */}
        {stage === 'login' && (
          <div className="max-w-lg mx-auto bg-white border border-[#E9DCC5] rounded-3xl p-6 sm:p-8 space-y-6">
            <div>
              <p className="text-xs font-medium text-[#A9563F] mb-1.5">
                Secure Mobile Verification
              </p>
              <h1 className="font-display text-3xl font-semibold text-[#292A28]">
                {authMode === 'signin' ? 'Sign in to MY RITUALS' : 'Create your account'}
              </h1>
              <p className="text-sm text-[#77746F] mt-1">
                {authMode === 'signin'
                  ? 'Enter your mobile number to receive a one-time verification code.'
                  : 'Register with your mobile number to personalise your communities and bookings.'}
              </p>
            </div>

            {/* Sign In vs New Account Switch */}
            <div className="grid grid-cols-2 gap-1 p-1 bg-[#FAF9F6] border border-[#E9DCC5] rounded-xl">
              <button
                type="button"
                onClick={() => {
                  setAuthMode('signin');
                  setError('');
                }}
                className={`min-h-[42px] rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors ${
                  authMode === 'signin'
                    ? 'bg-white text-[#292A28] shadow-xs'
                    : 'text-[#77746F]'
                }`}
              >
                <LogIn className="w-3.5 h-3.5" /> Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMode('register');
                  setError('');
                }}
                className={`min-h-[42px] rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors ${
                  authMode === 'register'
                    ? 'bg-white text-[#292A28] shadow-xs'
                    : 'text-[#77746F]'
                }`}
              >
                <UserPlus className="w-3.5 h-3.5" /> New Account
              </button>
            </div>

            {/* Google Sign-In / Sign-Up */}
            <button
              type="button"
              disabled={busy}
              onClick={handleGoogleAuth}
              className="w-full min-h-[48px] px-5 rounded-xl border border-[#E9DCC5] bg-white hover:bg-[#FAF9F6] text-[#292A28] text-sm font-semibold transition-colors inline-flex items-center justify-center gap-3 disabled:opacity-40"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 48 48"
                className="w-5 h-5 shrink-0"
                aria-hidden="true"
              >
                <path
                  fill="#EA4335"
                  d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                />
                <path
                  fill="#4285F4"
                  d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                />
                <path
                  fill="#FBBC05"
                  d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                />
                <path
                  fill="#34A853"
                  d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                />
              </svg>
              <span>
                {authMode === 'signin'
                  ? 'Sign in with Google'
                  : 'Sign up with Google'}
              </span>
            </button>

            <div className="flex items-center gap-3 text-xs text-[#77746F]">
              <span className="h-px flex-1 bg-[#E9DCC5]" />
              <span>or continue with mobile OTP</span>
              <span className="h-px flex-1 bg-[#E9DCC5]" />
            </div>

            <form onSubmit={handleVerifyLogin} className="space-y-4">
              {authMode === 'register' && (
                <>
                  <div>
                    <label className="block text-sm font-medium text-[#292A28] mb-1.5">
                      Full Name
                    </label>
                    <input
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="e.g. Rajeshwari Nair"
                      className="w-full min-h-[48px] px-4 rounded-xl border border-[#E9DCC5] bg-[#FAF9F6] text-[15px] focus:bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-[#292A28] mb-1.5">
                      Email Address (Optional)
                    </label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@example.in"
                      className="w-full min-h-[48px] px-4 rounded-xl border border-[#E9DCC5] bg-[#FAF9F6] text-[15px] focus:bg-white"
                    />
                  </div>
                </>
              )}

              <div>
                <label className="block text-sm font-medium text-[#292A28] mb-1.5">
                  Mobile Number
                </label>
                <div className="flex gap-2">
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder={
                      authMode === 'signin' ? '+91 98450 21490' : '+91 98450 00000'
                    }
                    className="flex-1 min-h-[48px] px-4 rounded-xl border border-[#E9DCC5] bg-[#FAF9F6] text-[15px] focus:bg-white tabular-nums"
                  />
                  <button
                    type="button"
                    disabled={busy || phone.trim().length < 8}
                    onClick={handleSendOtp}
                    className="min-h-[48px] px-4 rounded-xl bg-[#292A28] text-white text-sm font-medium hover:bg-[#3c3d3a] disabled:opacity-40 whitespace-nowrap"
                  >
                    {otpSent ? 'Resend' : 'Send OTP'}
                  </button>
                </div>
              </div>

              {otpSent && (
                <div className="p-4 rounded-2xl bg-[#FAF9F6] border border-[#E9DCC5] space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-sm font-medium text-[#292A28]">
                      Enter 6-digit OTP
                    </label>
                    {otpHint && (
                      <span className="text-xs text-[#81917A] font-mono-tabular">
                        Test OTP: {otpHint}
                      </span>
                    )}
                  </div>
                  <input
                    type="text"
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value)}
                    placeholder="6-digit code"
                    className="w-full min-h-[48px] px-4 rounded-xl border border-[#E9DCC5] bg-white text-base tracking-widest font-mono-tabular"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={busy || !otpSent || otpCode.trim().length < 4}
                className="w-full min-h-[48px] px-6 rounded-xl bg-[#A9563F] text-white text-sm font-semibold hover:bg-[#934833] disabled:opacity-40 inline-flex items-center justify-center gap-2"
              >
                <Smartphone className="w-4 h-4" />
                {busy
                  ? 'Verifying...'
                  : authMode === 'signin'
                  ? 'Verify OTP & Sign In'
                  : 'Verify & Continue Setup'}
              </button>
            </form>

            {onQuickDemoLogin && (
              <div className="pt-4 border-t border-[#E9DCC5] text-center">
                <button
                  type="button"
                  onClick={onQuickDemoLogin}
                  className="min-h-[44px] px-4 text-xs font-semibold text-[#A9563F] hover:underline"
                >
                  Continue with Sample Member Account (Ananya Deshmukh)
                </button>
              </div>
            )}
          </div>
        )}

        {/* STAGE: ROLES (For newly registered users) */}
        {stage === 'roles' && (
          <div className="bg-white border border-[#E9DCC5] rounded-3xl p-6 sm:p-8">
            <h1 className="font-display text-3xl font-semibold text-[#292A28] mb-2">
              How would you like to participate?
            </h1>
            <p className="text-sm text-[#77746F] mb-6">
              Select one or more roles. You can switch or add roles later without creating another account.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-8">
              {ROLE_CARDS.map((card) => {
                const selected = roles.includes(card.id);
                return (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => toggleRole(card.id)}
                    className={`text-left p-5 rounded-2xl border transition-colors min-h-[96px] flex flex-col justify-between ${
                      selected
                        ? 'border-[#A9563F] bg-[#A9563F]/[0.04]'
                        : 'border-[#E9DCC5] bg-[#FAF9F6]/60 hover:bg-[#FAF9F6]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <span className="text-base font-semibold text-[#292A28]">
                        {card.title}
                      </span>
                      <span
                        className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 border ${
                          selected
                            ? 'bg-[#A9563F] border-[#A9563F] text-white'
                            : 'border-[#77746F]/40 bg-white'
                        }`}
                      >
                        {selected && <Check className="w-3.5 h-3.5" />}
                      </span>
                    </div>
                    <p className="text-xs text-[#77746F] mt-2 leading-relaxed">
                      {card.subtitle}
                    </p>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-end pt-4 border-t border-[#E9DCC5]">
              <button
                type="button"
                onClick={() => setStage('religion')}
                className="min-h-[48px] px-6 rounded-xl bg-[#A9563F] text-white text-sm font-semibold hover:bg-[#934833] inline-flex items-center gap-2"
              >
                Continue <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* STAGE: RELIGION SELECTION */}
        {stage === 'religion' && (
          <div className="bg-white border border-[#E9DCC5] rounded-3xl p-6 sm:p-8">
            <h1 className="font-display text-3xl font-semibold text-[#292A28] mb-2 [text-wrap:balance]">
              Which religion or community would you like to connect with?
            </h1>
            <p className="text-sm text-[#77746F] mb-5 leading-relaxed">
              We ask this solely to tailor your home screen, calendars, and preparation checklists. You may select multiple communities, skip, or explore all traditions anytime.
            </p>

            <div className="p-4 rounded-2xl bg-[#FAF9F6] border border-[#E9DCC5] mb-6 flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-[#81917A] shrink-0 mt-0.5" />
              <div className="text-xs text-[#292A28] leading-relaxed">
                <p className="font-semibold mb-1">Privacy & Consent Commitment (DPDP Act)</p>
                <p className="text-[#77746F]">
                  Your community preferences are never shown publicly, never shared with advertisers, and can be edited or erased from Profile → Privacy Settings at any moment.
                </p>
                <label className="mt-2.5 inline-flex items-center gap-2 font-medium text-[#292A28] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={consentGranted}
                    onChange={(e) => setConsentGranted(e.target.checked)}
                    className="w-4 h-4 accent-[#A9563F]"
                  />
                  <span>I consent to using these selections to personalise my home feed</span>
                </label>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 mb-6">
              {config.religions.map((rel) => {
                const selected = selectedReligions.includes(rel.id);
                return (
                  <button
                    key={rel.id}
                    type="button"
                    onClick={() => toggleReligion(rel.id)}
                    className={`text-left p-4 rounded-2xl border transition-colors min-h-[82px] flex flex-col justify-between ${
                      selected
                        ? 'border-[#A9563F] bg-[#A9563F]/[0.05]'
                        : 'border-[#E9DCC5] bg-white hover:bg-[#FAF9F6]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[15px] text-[#292A28]">
                        {rel.name}
                      </span>
                      {selected && <Check className="w-4 h-4 text-[#A9563F] shrink-0" />}
                    </div>
                    <p className="text-xs text-[#77746F] mt-1 line-clamp-2">
                      {rel.description}
                    </p>
                  </button>
                );
              })}
            </div>

            {activeReligionConfigs.length > 0 && (
              <div className="pt-5 border-t border-[#E9DCC5] mb-6">
                <p className="text-sm font-semibold text-[#292A28] mb-1">
                  Optional: Select tradition or denomination
                </p>
                <div className="flex flex-wrap gap-2 mt-3">
                  {activeReligionConfigs.flatMap((r) =>
                    r.traditions.map((t) => {
                      const active = selectedTraditions.includes(t.id);
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => toggleTradition(t.id)}
                          className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-medium border transition-colors ${
                            active
                              ? 'bg-[#292A28] text-white border-[#292A28]'
                              : 'bg-[#FAF9F6] text-[#292A28] border-[#E9DCC5] hover:bg-[#E9DCC5]/40'
                          }`}
                        >
                          {r.name} · {t.name}
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            )}

            <div className="flex items-center justify-between pt-4 border-t border-[#E9DCC5]">
              <button
                type="button"
                onClick={() => setStage('roles')}
                className="min-h-[44px] px-4 text-sm font-medium text-[#77746F] hover:text-[#292A28] inline-flex items-center gap-1.5"
              >
                <ArrowLeft className="w-4 h-4" /> Back
              </button>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedReligions(['undisclosed']);
                    setStage('language');
                  }}
                  className="min-h-[44px] px-4 text-sm font-medium text-[#77746F] hover:text-[#292A28]"
                >
                  Skip
                </button>
                <button
                  type="button"
                  onClick={() => setStage('language')}
                  className="min-h-[48px] px-6 rounded-xl bg-[#A9563F] text-white text-sm font-semibold hover:bg-[#934833] inline-flex items-center gap-2"
                >
                  Continue <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* STAGE: LANGUAGE */}
        {stage === 'language' && (
          <div className="bg-white border border-[#E9DCC5] rounded-3xl p-6 sm:p-8">
            <div className="flex items-center gap-2 text-[#A9563F] text-xs font-medium mb-2">
              <Globe className="w-4 h-4" />
              <span>Language & Script Support</span>
            </div>
            <h1 className="font-display text-3xl font-semibold text-[#292A28] mb-2">
              Choose your preferred language
            </h1>
            <p className="text-sm text-[#77746F] mb-6">
              Supports English, Hindi, and regional Indian languages including right-to-left script layout where applicable.
            </p>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 mb-8">
              {config.languages.map((lang) => {
                const selected = language === lang.code;
                return (
                  <button
                    key={lang.code}
                    type="button"
                    onClick={() => setLanguage(lang.code)}
                    className={`p-3.5 rounded-2xl border text-left transition-colors min-h-[68px] ${
                      selected
                        ? 'border-[#A9563F] bg-[#A9563F]/[0.05]'
                        : 'border-[#E9DCC5] bg-[#FAF9F6]/50 hover:bg-[#FAF9F6]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-sm text-[#292A28]">
                        {lang.nativeName}
                      </span>
                      {selected && <Check className="w-4 h-4 text-[#A9563F]" />}
                    </div>
                    <span className="text-xs text-[#77746F] block mt-0.5">
                      {lang.name}
                      {lang.rtl ? ' · RTL' : ''}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between pt-4 border-t border-[#E9DCC5]">
              <button
                type="button"
                onClick={() => setStage('religion')}
                className="min-h-[44px] px-4 text-sm font-medium text-[#77746F] hover:text-[#292A28] inline-flex items-center gap-1.5"
              >
                <ArrowLeft className="w-4 h-4" /> Back
              </button>
              <button
                type="button"
                onClick={() => setStage('location')}
                className="min-h-[48px] px-6 rounded-xl bg-[#A9563F] text-white text-sm font-semibold hover:bg-[#934833] inline-flex items-center gap-2"
              >
                Continue <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* STAGE: LOCATION */}
        {stage === 'location' && (
          <div className="bg-white border border-[#E9DCC5] rounded-3xl p-6 sm:p-8 max-w-xl mx-auto">
            <div className="flex items-center gap-2 text-[#A9563F] text-xs font-medium mb-2">
              <MapPin className="w-4 h-4" />
              <span>City & PIN Code</span>
            </div>
            <h1 className="font-display text-3xl font-semibold text-[#292A28] mb-2">
              Where are you located?
            </h1>
            <p className="text-sm text-[#77746F] mb-6">
              Optional—helps us surface local practitioners and neighbourhood events.
            </p>

            <div className="space-y-4 mb-6">
              <div>
                <label className="block text-sm font-medium text-[#292A28] mb-1.5">
                  City
                </label>
                <select
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full min-h-[48px] px-4 rounded-xl border border-[#E9DCC5] bg-[#FAF9F6] text-[15px]"
                >
                  <option value="Bengaluru">Bengaluru</option>
                  <option value="Mumbai">Mumbai</option>
                  <option value="New Delhi">New Delhi</option>
                  <option value="Pune">Pune</option>
                  <option value="Hyderabad">Hyderabad</option>
                  <option value="Kochi">Kochi</option>
                  <option value="Ahmedabad">Ahmedabad</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-[#292A28] mb-1.5">
                  PIN Code
                </label>
                <input
                  type="text"
                  value={pinCode}
                  onChange={(e) => setPinCode(e.target.value)}
                  maxLength={6}
                  placeholder="560038"
                  className="w-full min-h-[48px] px-4 rounded-xl border border-[#E9DCC5] bg-[#FAF9F6] text-[15px] font-mono-tabular"
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-4 border-t border-[#E9DCC5]">
              <button
                type="button"
                onClick={() => setStage('language')}
                className="min-h-[44px] px-4 text-sm font-medium text-[#77746F] hover:text-[#292A28] inline-flex items-center gap-1.5"
              >
                <ArrowLeft className="w-4 h-4" /> Back
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleFinishRegistration}
                className="min-h-[48px] px-6 rounded-xl bg-[#A9563F] text-white text-sm font-semibold hover:bg-[#934833] disabled:opacity-40 inline-flex items-center gap-2"
              >
                {busy ? 'Personalising...' : 'Enter MY RITUALS'}
                <Check className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
