import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { store } from './server/store';
import type {
  Booking,
  BookingMode,
  BookingStatus,
  CommunityEvent,
  Course,
  UserProfile,
  UserRole,
} from './src/types/rituals';

const app = express();
const PORT = Number(process.env.PORT || 3000);

app.use(express.json({ limit: '2mb' }));

// Simple token/user helper (defaults to active demo user if no header, or newly registered user)
function getCurrentUser(req: express.Request): UserProfile | undefined {
  const userId = (req.header('x-user-id') || 'user_demo_1').trim();
  const db = store.getState();
  return db.users.find((u) => u.id === userId) ?? db.users[0];
}

function isSlotBooked(practitionerId: string, date: string, timeSlot: string): boolean {
  const db = store.getState();
  const blockingStatuses: BookingStatus[] = [
    'pending_payment',
    'awaiting_acceptance',
    'confirmed',
    'in_progress',
  ];
  return db.bookings.some(
    (b) =>
      b.practitionerId === practitionerId &&
      b.date === date &&
      b.timeSlot === timeSlot &&
      blockingStatuses.includes(b.status)
  );
}

function computeBookingQuote(
  serviceId: string,
  mode: BookingMode,
  couponCode?: string
) {
  const db = store.getState();
  const service = db.services.find((s) => s.id === serviceId);
  if (!service) return null;
  const practitioner = db.practitioners.find((p) => p.id === service.practitionerId);
  if (!practitioner) return null;

  const baseAmount = service.basePrice;
  const modeFee = mode === 'venue' ? 400 : mode === 'customer_home' ? 0 : 0;
  const subtotal = baseAmount + modeFee;

  let discountAmount = 0;
  let appliedCoupon: string | undefined;
  if (couponCode) {
    const coupon = db.config.coupons.find(
      (c) => c.code.toUpperCase() === couponCode.trim().toUpperCase()
    );
    if (coupon && subtotal >= coupon.minAmount) {
      discountAmount =
        coupon.discountType === 'percent'
          ? Math.round((subtotal * coupon.value) / 100)
          : coupon.value;
      appliedCoupon = coupon.code;
    }
  }

  const totalAmount = Math.max(0, subtotal - discountAmount);
  const commissionAmount = Math.round(totalAmount * practitioner.commissionRate);
  const practitionerSettlement = Math.max(0, totalAmount - commissionAmount);

  return {
    service,
    practitioner,
    baseAmount,
    modeFee,
    discountAmount,
    appliedCoupon,
    commissionAmount,
    practitionerSettlement,
    totalAmount,
  };
}

// =========================================================================
// API v1 ROUTES
// =========================================================================

// 1. Config & Metadata
app.get('/api/v1/config', (_req, res) => {
  const db = store.getState();
  res.json({ config: db.config });
});

// 2. Authentication & Onboarding
function normalizePhoneKey(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  return digits.length >= 10 ? digits.slice(-10) : raw.trim();
}

app.post('/api/v1/auth/send-otp', (req, res) => {
  const { phone } = req.body as { phone?: string };
  if (!phone || phone.trim().length < 8) {
    return res.status(400).json({ error: 'Please enter a valid 10-digit mobile number.' });
  }
  const normalized = normalizePhoneKey(phone);
  const code = '482910';
  const db = store.getState();
  db.otpRequests[normalized] = {
    code,
    expiresAt: Date.now() + 5 * 60 * 1000,
  };
  store.save();
  res.json({
    sent: true,
    phone: phone.trim(),
    demoOtpHint: code,
    message: 'Verification OTP sent to your mobile number.',
  });
});

app.post('/api/v1/auth/verify-otp', (req, res) => {
  const { phone, code, name, email, roles } = req.body as {
    phone?: string;
    code?: string;
    name?: string;
    email?: string;
    roles?: UserRole[];
  };
  if (!phone || !code) {
    return res.status(400).json({ error: 'Mobile number and OTP code are required.' });
  }
  const db = store.getState();
  const key = normalizePhoneKey(phone);
  const record = db.otpRequests[key];
  if (!record || record.code !== code.trim() || record.expiresAt < Date.now()) {
    return res.status(401).json({ error: 'Invalid or expired OTP. Please request a new code.' });
  }
  delete db.otpRequests[key];

  let user = db.users.find((u) => normalizePhoneKey(u.phone) === key);
  if (!user) {
    const assignedRoles: UserRole[] =
      roles && roles.length > 0 ? roles : ['customer'];
    user = {
      id: `user_${Date.now()}`,
      name: name?.trim() || 'Community Member',
      phone: phone.trim(),
      email: email?.trim() || '',
      roles: assignedRoles,
      activeRole: assignedRoles[0],
      selectedReligions: [],
      selectedTraditions: [],
      preferredLanguage: 'en',
      city: 'Bengaluru',
      pinCode: '560001',
      addresses: [],
      familyMembers: [],
      favouritePractitionerIds: [],
      favouriteServiceIds: [],
      notificationPrefs: { push: true, sms: true, email: false, whatsapp: false },
      consentHistory: [
        {
          id: `con_${Date.now()}`,
          purpose: 'Account registration & mobile verification under DPDP Act 2023',
          granted: true,
          timestamp: new Date().toISOString(),
        },
      ],
      onboardingComplete: false,
    };
    db.users.push(user);
    store.logAudit(user.id, 'USER_REGISTERED', user.id);
  }
  store.save();
  res.json({ user, token: `myr_tok_${user.id}` });
});

app.post('/api/v1/auth/google', async (req, res) => {
  const { idToken, roles } = req.body as {
    idToken?: string;
    roles?: UserRole[];
  };
  if (!idToken) {
    return res.status(400).json({ error: 'Google ID token is required.' });
  }

  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (!fs.existsSync(cfgPath)) {
      return res.status(503).json({ error: 'Firebase configuration missing on server.' });
    }
    const fbConfig = JSON.parse(fs.readFileSync(cfgPath, 'utf-8')) as {
      apiKey?: string;
    };
    if (!fbConfig.apiKey) {
      return res.status(503).json({ error: 'Firebase API key missing.' });
    }

    const verifyRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(
        fbConfig.apiKey
      )}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );
    const verifyData = (await verifyRes.json()) as {
      users?: Array<{
        localId: string;
        email?: string;
        displayName?: string;
        emailVerified?: boolean;
      }>;
      error?: { message?: string };
    };

    const fbAccount = verifyData.users?.[0];
    if (!verifyRes.ok || !fbAccount?.localId) {
      return res.status(401).json({
        error: verifyData.error?.message || 'Unable to verify Google account.',
      });
    }

    const db = store.getState();
    const emailLower = (fbAccount.email || '').trim().toLowerCase();
    let user = db.users.find(
      (u) =>
        u.firebaseUid === fbAccount.localId ||
        (emailLower && u.email.trim().toLowerCase() === emailLower)
    );

    let isNewUser = false;
    if (!user) {
      isNewUser = true;
      const assignedRoles: UserRole[] =
        roles && roles.length > 0 ? roles : ['customer'];
      user = {
        id: `user_${Date.now()}`,
        firebaseUid: fbAccount.localId,
        authProvider: 'google',
        name: fbAccount.displayName?.trim() || 'Community Member',
        phone: '',
        email: fbAccount.email?.trim() || '',
        roles: assignedRoles,
        activeRole: assignedRoles[0],
        selectedReligions: [],
        selectedTraditions: [],
        preferredLanguage: 'en',
        city: 'Bengaluru',
        pinCode: '560001',
        addresses: [],
        familyMembers: [],
        favouritePractitionerIds: [],
        favouriteServiceIds: [],
        notificationPrefs: { push: true, sms: false, email: true, whatsapp: false },
        consentHistory: [
          {
            id: `con_${Date.now()}`,
            purpose: 'Account registration via Google Sign-In under DPDP Act 2023',
            granted: true,
            timestamp: new Date().toISOString(),
          },
        ],
        onboardingComplete: false,
      };
      db.users.push(user);
      store.logAudit(user.id, 'USER_REGISTERED_GOOGLE', user.id);
    } else {
      user.firebaseUid = fbAccount.localId;
      user.authProvider = 'google';
      store.logAudit(user.id, 'USER_LOGIN_GOOGLE', user.id);
    }

    store.save();
    res.json({ user, token: `myr_tok_${user.id}`, isNewUser });
  } catch (err) {
    console.error('Google auth verification failed:', err);
    res.status(500).json({ error: 'Unable to complete Google sign-in right now.' });
  }
});

app.get('/api/v1/user/me', (req, res) => {
  const user = getCurrentUser(req);
  if (!user) return res.status(404).json({ error: 'User profile not found.' });
  res.json({ user });
});

app.put('/api/v1/user/preferences', (req, res) => {
  const user = getCurrentUser(req);
  if (!user) return res.status(404).json({ error: 'User not found.' });

  const {
    name,
    email,
    selectedReligions,
    selectedTraditions,
    preferredLanguage,
    city,
    pinCode,
    notificationPrefs,
    onboardingComplete,
    consentNote,
    roles,
  } = req.body as Partial<UserProfile> & { consentNote?: string };

  if (typeof name === 'string' && name.trim()) user.name = name.trim();
  if (typeof email === 'string') user.email = email.trim();
  if (Array.isArray(selectedReligions)) user.selectedReligions = selectedReligions;
  if (Array.isArray(selectedTraditions)) user.selectedTraditions = selectedTraditions;
  if (typeof preferredLanguage === 'string') user.preferredLanguage = preferredLanguage;
  if (typeof city === 'string') user.city = city.trim();
  if (typeof pinCode === 'string') user.pinCode = pinCode.trim();
  if (notificationPrefs) user.notificationPrefs = { ...user.notificationPrefs, ...notificationPrefs };
  if (typeof onboardingComplete === 'boolean') user.onboardingComplete = onboardingComplete;
  if (Array.isArray(roles) && roles.length > 0) {
    user.roles = Array.from(new Set(['customer', ...roles])) as UserRole[];
  }
  if (consentNote) {
    user.consentHistory.unshift({
      id: `con_${Date.now()}`,
      purpose: consentNote,
      granted: true,
      timestamp: new Date().toISOString(),
    });
  }

  store.logAudit(user.id, 'PREFERENCES_UPDATED', user.id);
  store.save();
  res.json({ user });
});

app.post('/api/v1/user/active-role', (req, res) => {
  const user = getCurrentUser(req);
  if (!user) return res.status(404).json({ error: 'User not found.' });
  const { role } = req.body as { role: UserRole };
  if (!['customer', 'practitioner', 'organiser', 'instructor'].includes(role)) {
    return res.status(400).json({ error: 'Invalid role selected.' });
  }
  if (!user.roles.includes(role)) {
    user.roles.push(role);
  }
  user.activeRole = role;
  store.logAudit(user.id, 'ROLE_SWITCHED', role);
  store.save();
  res.json({ user });
});

app.post('/api/v1/user/addresses', (req, res) => {
  const user = getCurrentUser(req);
  if (!user) return res.status(404).json({ error: 'User not found.' });
  const { label, line1, city, pinCode } = req.body as {
    label: string;
    line1: string;
    city: string;
    pinCode: string;
  };
  if (!label || !line1 || !city || !pinCode) {
    return res.status(400).json({ error: 'All address fields are required.' });
  }
  user.addresses.push({
    id: `addr_${Date.now()}`,
    label: label.trim(),
    line1: line1.trim(),
    city: city.trim(),
    pinCode: pinCode.trim(),
  });
  store.save();
  res.json({ user });
});

app.post('/api/v1/user/family', (req, res) => {
  const user = getCurrentUser(req);
  if (!user) return res.status(404).json({ error: 'User not found.' });
  const { name, relation, birthDate, communityNote } = req.body as {
    name: string;
    relation: string;
    birthDate?: string;
    communityNote?: string;
  };
  if (!name || !relation) {
    return res.status(400).json({ error: 'Family member name and relation are required.' });
  }
  user.familyMembers.push({
    id: `fam_${Date.now()}`,
    name: name.trim(),
    relation: relation.trim(),
    birthDate,
    communityNote,
  });
  store.save();
  res.json({ user });
});

app.delete('/api/v1/user/family/:id', (req, res) => {
  const user = getCurrentUser(req);
  if (!user) return res.status(404).json({ error: 'User not found.' });
  user.familyMembers = user.familyMembers.filter((f) => f.id !== req.params.id);
  store.save();
  res.json({ user });
});

app.post('/api/v1/user/favourites', (req, res) => {
  const user = getCurrentUser(req);
  if (!user) return res.status(404).json({ error: 'User not found.' });
  const { type, targetId } = req.body as { type: 'practitioner' | 'service'; targetId: string };
  if (type === 'practitioner') {
    const exists = user.favouritePractitionerIds.includes(targetId);
    user.favouritePractitionerIds = exists
      ? user.favouritePractitionerIds.filter((id) => id !== targetId)
      : [...user.favouritePractitionerIds, targetId];
  } else if (type === 'service') {
    const exists = user.favouriteServiceIds.includes(targetId);
    user.favouriteServiceIds = exists
      ? user.favouriteServiceIds.filter((id) => id !== targetId)
      : [...user.favouriteServiceIds, targetId];
  }
  store.save();
  res.json({ user });
});

app.delete('/api/v1/user/account', (req, res) => {
  const user = getCurrentUser(req);
  if (!user) return res.status(404).json({ error: 'User not found.' });
  const db = store.getState();
  // Reset personal preferences for demo safety or delete non-demo user
  if (user.id === 'user_demo_1') {
    user.selectedReligions = ['undisclosed'];
    user.selectedTraditions = [];
    user.familyMembers = [];
    user.addresses = [];
    user.consentHistory = [
      {
        id: `con_${Date.now()}`,
        purpose: 'Personal data erased & preferences cleared per DPDP right to erasure',
        granted: false,
        timestamp: new Date().toISOString(),
      },
    ];
    store.logAudit(user.id, 'DATA_ERASED', user.id);
    store.save();
    return res.json({ deleted: true, user });
  }
  db.users = db.users.filter((u) => u.id !== user.id);
  store.logAudit(user.id, 'ACCOUNT_DELETED', user.id);
  store.save();
  res.json({ deleted: true });
});

// 3. Personalised Home Feed
app.get('/api/v1/home', (req, res) => {
  const user = getCurrentUser(req);
  const db = store.getState();
  const exploreAll = req.query.exploreAll === 'true';

  const preferredReligions =
    !exploreAll &&
    user &&
    user.selectedReligions.length > 0 &&
    !user.selectedReligions.includes('undisclosed')
      ? user.selectedReligions
      : [];

  const filterByCommunity = <T extends { religionId?: string; religionIds?: string[] }>(
    items: T[]
  ): T[] => {
    if (preferredReligions.length === 0) return items;
    const matched = items.filter((item) => {
      if (item.religionId) return preferredReligions.includes(item.religionId) || item.religionId === 'other';
      if (item.religionIds) return item.religionIds.some((r) => preferredReligions.includes(r));
      return true;
    });
    return matched.length > 0 ? matched : items;
  };

  const recommendedPractitioners = filterByCommunity(db.practitioners);
  const popularServices = filterByCommunity(db.services);
  const upcomingEvents = filterByCommunity(db.events);
  const learningCourses = filterByCommunity(db.courses);
  const checklists = filterByCommunity(db.checklists);
  const upcomingObservances = filterByCommunity(db.calendar).sort((a, b) =>
    a.date.localeCompare(b.date)
  );

  const popularInLocation = db.practitioners.filter(
    (p) => !user?.city || p.city.toLowerCase() === user.city.toLowerCase()
  );

  res.json({
    personalisedFor: preferredReligions,
    exploreAll,
    categories: db.config.categories,
    recommendedPractitioners,
    popularServices,
    upcomingEvents,
    learningCourses,
    checklists,
    upcomingObservances,
    popularInLocation: popularInLocation.length > 0 ? popularInLocation : db.practitioners.slice(0, 3),
  });
});

// 4. Discover & Multi-Filter Search
app.get('/api/v1/discover', (req, res) => {
  const db = store.getState();
  const q = String(req.query.q || '').trim().toLowerCase();
  const religion = String(req.query.religion || 'all');
  const tradition = String(req.query.tradition || 'all');
  const city = String(req.query.city || 'all');
  const language = String(req.query.language || 'all');
  const verifiedOnly = req.query.verified === 'true';
  const minRating = Number(req.query.minRating || 0);
  const maxPrice = Number(req.query.maxPrice || 100000);
  const sort = String(req.query.sort || 'recommended');

  let practitioners = db.practitioners.filter((p) => {
    if (religion !== 'all' && !p.religionIds.includes(religion)) return false;
    if (tradition !== 'all' && !p.traditionIds.includes(tradition)) return false;
    if (city !== 'all' && p.city.toLowerCase() !== city.toLowerCase()) return false;
    if (language !== 'all' && !p.languages.some((l) => l.toLowerCase() === language.toLowerCase()))
      return false;
    if (verifiedOnly && !p.verified) return false;
    if (p.rating < minRating) return false;
    if (p.startingPrice > maxPrice) return false;
    if (q) {
      const hay = `${p.name} ${p.title} ${p.city} ${p.bio} ${p.expertise.join(' ')}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  if (sort === 'highest_rated') practitioners.sort((a, b) => b.rating - a.rating);
  else if (sort === 'most_experienced') practitioners.sort((a, b) => b.experienceYears - a.experienceYears);
  else if (sort === 'nearest') practitioners.sort((a, b) => a.distanceKm - b.distanceKm);
  else if (sort === 'price_asc') practitioners.sort((a, b) => a.startingPrice - b.startingPrice);
  else if (sort === 'price_desc') practitioners.sort((a, b) => b.startingPrice - a.startingPrice);

  const services = db.services.filter((s) => {
    if (religion !== 'all' && s.religionId !== religion) return false;
    if (tradition !== 'all' && s.traditionId !== tradition) return false;
    if (s.basePrice > maxPrice) return false;
    if (q) {
      const hay = `${s.title} ${s.description} ${s.religionName} ${s.traditionName} ${s.practitionerName}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const events = db.events.filter((e) => {
    if (religion !== 'all' && e.religionId !== religion) return false;
    if (city !== 'all' && e.city.toLowerCase() !== city.toLowerCase()) return false;
    if (q) {
      const hay = `${e.title} ${e.description} ${e.religionName} ${e.city}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const courses = db.courses.filter((c) => {
    if (religion !== 'all' && c.religionId !== religion) return false;
    if (c.price > maxPrice) return false;
    if (q) {
      const hay = `${c.title} ${c.description} ${c.instructorName} ${c.religionName}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  res.json({ practitioners, services, events, courses });
});

// 5. Practitioner Details & Practitioner Role Actions
app.get('/api/v1/practitioners/:id', (req, res) => {
  const db = store.getState();
  const practitioner = db.practitioners.find((p) => p.id === req.params.id);
  if (!practitioner) return res.status(404).json({ error: 'Practitioner not found.' });

  const services = db.services.filter((s) => s.practitionerId === practitioner.id);
  const reviews = db.reviews.filter((r) => r.practitionerId === practitioner.id);

  // Filter out booked slots in real time
  const availability = practitioner.availability.map((day) => ({
    date: day.date,
    slots: day.slots.map((slot) => ({
      time: slot,
      available: !isSlotBooked(practitioner.id, day.date, slot),
    })),
  }));

  res.json({ practitioner, services, reviews, availability });
});

app.get('/api/v1/practitioner/dashboard', (req, res) => {
  const user = getCurrentUser(req);
  const db = store.getState();
  // Link demo user to prac_1 if practitioner profile exists
  const practitioner =
    db.practitioners.find((p) => p.userId === user?.id) ?? db.practitioners[0];

  const myBookings = db.bookings.filter((b) => b.practitionerId === practitioner.id);
  const myServices = db.services.filter((s) => s.practitionerId === practitioner.id);
  const myReviews = db.reviews.filter((r) => r.practitionerId === practitioner.id);

  const totalEarnings = myBookings
    .filter((b) => b.paymentStatus === 'paid' && b.status !== 'refunded')
    .reduce((sum, b) => sum + b.practitionerSettlement, 0);

  const pendingSettlements = myBookings
    .filter((b) => b.paymentStatus === 'paid' && ['awaiting_acceptance', 'confirmed', 'in_progress'].includes(b.status))
    .reduce((sum, b) => sum + b.practitionerSettlement, 0);

  res.json({
    practitioner,
    stats: {
      totalBookings: myBookings.length,
      pendingBookings: myBookings.filter((b) => b.status === 'awaiting_acceptance').length,
      upcomingAppointments: myBookings.filter((b) => b.status === 'confirmed').length,
      completedServices: myBookings.filter((b) => b.status === 'completed').length,
      totalEarnings,
      pendingSettlements,
      averageRating: practitioner.rating,
    },
    bookings: myBookings,
    services: myServices,
    reviews: myReviews,
  });
});

app.post('/api/v1/practitioner/services', (req, res) => {
  const user = getCurrentUser(req);
  const db = store.getState();
  const practitioner =
    db.practitioners.find((p) => p.userId === user?.id) ?? db.practitioners[0];
  const { title, description, religionId, traditionId, durationMinutes, basePrice, modes, preparationInstructions } = req.body;
  if (!title || !basePrice) {
    return res.status(400).json({ error: 'Service title and price are required.' });
  }
  const rel = db.config.religions.find((r) => r.id === religionId) ?? db.config.religions[0];
  const trad = rel.traditions.find((t) => t.id === traditionId) ?? rel.traditions[0];

  const newService = {
    id: `srv_${Date.now()}`,
    practitionerId: practitioner.id,
    practitionerName: practitioner.name,
    practitionerTitle: practitioner.title,
    title: String(title).trim(),
    description: String(description || 'Guided traditional household service.').trim(),
    religionId: rel.id,
    religionName: rel.name,
    traditionId: trad?.id || 'general',
    traditionName: trad?.name || 'General',
    categoryId: 'cat_services',
    categoryName: 'Ceremonies & Blessings',
    durationMinutes: Number(durationMinutes) || 90,
    basePrice: Number(basePrice),
    modes: Array.isArray(modes) && modes.length > 0 ? modes : (['customer_home', 'online'] as BookingMode[]),
    preparationInstructions: String(preparationInstructions || 'Keep a clean quiet space ready.'),
    checklistId: db.checklists.find((c) => c.religionId === rel.id)?.id || 'chk_1',
    rating: 5.0,
    popular: false,
  };
  db.services.unshift(newService);
  store.logAudit(user?.id || 'practitioner', 'SERVICE_CREATED', newService.id);
  store.save();
  res.status(201).json({ service: newService });
});

app.post('/api/v1/practitioner/qualifications', (req, res) => {
  const user = getCurrentUser(req);
  const db = store.getState();
  const practitioner =
    db.practitioners.find((p) => p.userId === user?.id) ?? db.practitioners[0];
  const { name, institution, specialisation, year } = req.body;
  if (!name || !institution) {
    return res.status(400).json({ error: 'Qualification name and institution are required.' });
  }
  practitioner.qualifications.push({
    id: `q_${Date.now()}`,
    name: String(name).trim(),
    institution: String(institution).trim(),
    specialisation: String(specialisation || 'Traditional Practice').trim(),
    year: Number(year) || 2020,
    verified: false, // Undergoes backend review process
  });
  store.save();
  res.status(201).json({ practitioner });
});

// 6. Bookings & Payments (Backend-Authoritative)
app.post('/api/v1/bookings/quote', (req, res) => {
  const { serviceId, mode, couponCode } = req.body as {
    serviceId: string;
    mode: BookingMode;
    couponCode?: string;
  };
  const quote = computeBookingQuote(serviceId, mode, couponCode);
  if (!quote) return res.status(404).json({ error: 'Service not found for pricing quote.' });
  res.json({
    baseAmount: quote.baseAmount,
    modeFee: quote.modeFee,
    discountAmount: quote.discountAmount,
    appliedCoupon: quote.appliedCoupon,
    totalAmount: quote.totalAmount,
    couponValid: Boolean(!couponCode || quote.appliedCoupon),
  });
});

app.get('/api/v1/bookings', (req, res) => {
  const user = getCurrentUser(req);
  const db = store.getState();
  const bookings = db.bookings
    .filter((b) => b.customerId === user?.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  res.json({ bookings });
});

app.post('/api/v1/bookings', (req, res) => {
  const user = getCurrentUser(req);
  if (!user) return res.status(401).json({ error: 'Authentication required.' });
  const db = store.getState();

  const { serviceId, mode, address, date, timeSlot, notes, couponCode, forFamilyMemberId } = req.body as {
    serviceId: string;
    mode: BookingMode;
    address: string;
    date: string;
    timeSlot: string;
    notes?: string;
    couponCode?: string;
    forFamilyMemberId?: string;
  };

  if (!serviceId || !mode || !date || !timeSlot) {
    return res.status(400).json({ error: 'Service, mode, date, and time slot are required.' });
  }

  const quote = computeBookingQuote(serviceId, mode, couponCode);
  if (!quote) return res.status(404).json({ error: 'Service not found.' });

  // Double-booking prevention check (server-authoritative lock)
  if (isSlotBooked(quote.practitioner.id, date, timeSlot)) {
    return res.status(409).json({
      error: `Selected slot (${date} at ${timeSlot}) was just reserved. Please pick another available time.`,
    });
  }

  const famMember = forFamilyMemberId
    ? user.familyMembers.find((f) => f.id === forFamilyMemberId)
    : undefined;

  const newBooking: Booking = {
    id: `bkg_${Date.now()}`,
    receiptNumber: `MYR-2026-${Math.floor(1000 + Math.random() * 8999)}`,
    customerId: user.id,
    customerName: user.name,
    forFamilyMemberId: famMember?.id,
    forFamilyMemberName: famMember?.name,
    practitionerId: quote.practitioner.id,
    practitionerName: quote.practitioner.name,
    practitionerTitle: quote.practitioner.title,
    serviceId: quote.service.id,
    serviceTitle: quote.service.title,
    religionName: quote.service.religionName,
    mode,
    address: mode === 'online' ? 'Online Video Session (Private Link Issued on Confirmation)' : address || `${user.city} ${user.pinCode}`,
    date,
    timeSlot,
    notes: notes?.trim() || '',
    status: 'pending_payment',
    baseAmount: quote.baseAmount,
    modeFee: quote.modeFee,
    discountAmount: quote.discountAmount,
    couponCode: quote.appliedCoupon,
    commissionAmount: quote.commissionAmount,
    practitionerSettlement: quote.practitionerSettlement,
    totalAmount: quote.totalAmount,
    paymentStatus: 'unpaid',
    createdAt: new Date().toISOString(),
    statusHistory: [
      {
        status: 'pending_payment',
        timestamp: new Date().toISOString(),
        note: 'Booking initiated and slot temporarily locked',
      },
    ],
    reviewed: false,
  };

  db.bookings.unshift(newBooking);
  store.logAudit(user.id, 'BOOKING_CREATED', newBooking.id);
  store.save();
  res.status(201).json({ booking: newBooking });
});

app.post('/api/v1/bookings/:id/pay', (req, res) => {
  const user = getCurrentUser(req);
  const db = store.getState();
  const booking = db.bookings.find((b) => b.id === req.params.id);
  if (!booking) return res.status(404).json({ error: 'Booking not found.' });

  const { paymentMethod, simulateOutcome } = req.body as {
    paymentMethod: string;
    simulateOutcome?: 'success' | 'failure';
  };

  if (simulateOutcome === 'failure') {
    booking.status = 'payment_failed';
    booking.paymentStatus = 'failed';
    booking.statusHistory.push({
      status: 'payment_failed',
      timestamp: new Date().toISOString(),
      note: `Payment attempt failed via ${paymentMethod || 'UPI'}. You may retry securely.`,
    });
    store.save();
    return res.status(402).json({
      error: 'Payment authorisation was declined by bank gateway. Please retry.',
      booking,
    });
  }

  booking.paymentStatus = 'paid';
  booking.paymentMethod = `${paymentMethod || 'UPI'} (Razorpay Verified)`;
  booking.transactionId = `pay_RZP_${Math.random().toString(36).slice(2, 10).toUpperCase()}`;
  booking.status = 'awaiting_acceptance';
  booking.statusHistory.push({
    status: 'awaiting_acceptance',
    timestamp: new Date().toISOString(),
    note: `Backend verified ₹${booking.totalAmount.toLocaleString('en-IN')} via ${booking.paymentMethod}`,
  });

  if (user) {
    store.addNotification(
      user.id,
      'payment',
      `Payment Verified · ${booking.receiptNumber}`,
      `₹${booking.totalAmount.toLocaleString('en-IN')} received for ${booking.serviceTitle}. Awaiting practitioner confirmation.`
    );
  }
  store.logAudit(user?.id || 'system', 'PAYMENT_VERIFIED', booking.id);
  store.save();
  res.json({ booking });
});

app.patch('/api/v1/bookings/:id/status', (req, res) => {
  const user = getCurrentUser(req);
  const db = store.getState();
  const booking = db.bookings.find((b) => b.id === req.params.id);
  if (!booking) return res.status(404).json({ error: 'Booking not found.' });

  const { action, newDate, newTimeSlot, reason } = req.body as {
    action: 'accept' | 'reject' | 'complete' | 'cancel' | 'reschedule';
    newDate?: string;
    newTimeSlot?: string;
    reason?: string;
  };

  const now = new Date().toISOString();

  if (action === 'accept') {
    booking.status = 'confirmed';
    booking.statusHistory.push({
      status: 'confirmed',
      timestamp: now,
      note: `Confirmed by ${booking.practitionerName}`,
    });
    store.addNotification(
      booking.customerId,
      'booking',
      `Booking Confirmed · ${booking.receiptNumber}`,
      `${booking.practitionerName} confirmed your ${booking.serviceTitle} on ${booking.date} at ${booking.timeSlot}.`
    );
  } else if (action === 'reject' || action === 'cancel') {
    booking.status = booking.paymentStatus === 'paid' ? 'refunded' : 'cancelled';
    if (booking.paymentStatus === 'paid') booking.paymentStatus = 'refunded';
    booking.statusHistory.push({
      status: booking.status,
      timestamp: now,
      note:
        action === 'reject'
          ? `Declined by practitioner${reason ? `: ${reason}` : ''}. Full refund initiated.`
          : `Cancelled per policy${reason ? `: ${reason}` : ''}. ${booking.paymentStatus === 'refunded' ? 'Refund processed to source method.' : ''}`,
    });
    store.addNotification(
      booking.customerId,
      'booking',
      `Booking ${booking.status === 'refunded' ? 'Cancelled & Refunded' : 'Cancelled'} · ${booking.receiptNumber}`,
      `${booking.serviceTitle} has been ${booking.status}.`
    );
  } else if (action === 'complete') {
    booking.status = 'completed';
    booking.statusHistory.push({
      status: 'completed',
      timestamp: now,
      note: 'Service marked completed. Eligible for verified review.',
    });
  } else if (action === 'reschedule') {
    if (!newDate || !newTimeSlot) {
      return res.status(400).json({ error: 'New date and time slot are required to reschedule.' });
    }
    if (isSlotBooked(booking.practitionerId, newDate, newTimeSlot)) {
      return res.status(409).json({ error: 'Requested reschedule slot is already reserved.' });
    }
    booking.date = newDate;
    booking.timeSlot = newTimeSlot;
    booking.statusHistory.push({
      status: booking.status,
      timestamp: now,
      note: `Rescheduled to ${newDate} at ${newTimeSlot}`,
    });
  }

  store.logAudit(user?.id || 'system', `BOOKING_${action.toUpperCase()}`, booking.id);
  store.save();
  res.json({ booking });
});

app.post('/api/v1/bookings/:id/review', (req, res) => {
  const user = getCurrentUser(req);
  const db = store.getState();
  const booking = db.bookings.find((b) => b.id === req.params.id);
  if (!booking) return res.status(404).json({ error: 'Booking not found.' });
  if (booking.status !== 'completed') {
    return res.status(400).json({ error: 'Only completed bookings are eligible for reviews.' });
  }
  if (booking.reviewed) {
    return res.status(409).json({ error: 'Review already submitted for this booking.' });
  }

  const { ratings, comment } = req.body as {
    ratings: {
      professionalism: number;
      punctuality: number;
      communication: number;
      serviceQuality: number;
      overall: number;
    };
    comment: string;
  };

  const review = {
    id: `rev_${Date.now()}`,
    bookingId: booking.id,
    serviceId: booking.serviceId,
    serviceTitle: booking.serviceTitle,
    practitionerId: booking.practitionerId,
    customerId: user?.id || booking.customerId,
    customerName: user?.name || booking.customerName,
    ratings,
    comment: String(comment || '').trim(),
    createdAt: new Date().toISOString(),
  };

  db.reviews.unshift(review);
  booking.reviewed = true;

  // Update practitioner aggregate rating
  const prac = db.practitioners.find((p) => p.id === booking.practitionerId);
  if (prac) {
    const pracReviews = db.reviews.filter((r) => r.practitionerId === prac.id);
    const avg =
      pracReviews.reduce((acc, r) => acc + r.ratings.overall, 0) / pracReviews.length;
    prac.rating = Number(avg.toFixed(1));
    prac.reviewCount = pracReviews.length;
  }

  store.save();
  res.status(201).json({ review, booking });
});

// 7. Events & Tickets
app.get('/api/v1/events', (req, res) => {
  const user = getCurrentUser(req);
  const db = store.getState();
  const myRegistrations = db.eventRegistrations.filter((r) => r.userId === user?.id);
  const organisedEvents = db.events.filter((e) => e.organiserId === user?.id);
  res.json({ events: db.events, myRegistrations, organisedEvents });
});

app.post('/api/v1/events', (req, res) => {
  const user = getCurrentUser(req);
  const db = store.getState();
  const body = req.body as Partial<CommunityEvent> & { ticketPrice?: number; ticketName?: string };
  if (!body.title || !body.date || !body.city) {
    return res.status(400).json({ error: 'Event title, date, and city are required.' });
  }
  const rel = db.config.religions.find((r) => r.id === body.religionId) ?? db.config.religions[7];
  const capacity = Number(body.capacity) || 50;
  const price = Number(body.ticketPrice) || 0;

  const newEvent: CommunityEvent = {
    id: `evt_${Date.now()}`,
    organiserId: user?.id || 'user_demo_1',
    organiserName: user?.name || 'Community Organiser',
    title: body.title.trim(),
    category: body.category || 'Community gatherings',
    religionId: rel.id,
    religionName: rel.name,
    traditionName: body.traditionName || rel.traditions[0]?.name || 'Open Community',
    description: body.description?.trim() || 'Community gathering welcoming neighbours and families.',
    imageKey: 'gathering',
    date: body.date,
    startTime: body.startTime || '06:00 PM',
    endTime: body.endTime || '08:00 PM',
    venue: body.venue?.trim() || 'Community Hall',
    city: body.city.trim(),
    mode: body.mode || 'offline',
    guests: body.guests && body.guests.length > 0 ? body.guests : [user?.name || 'Host'],
    capacity,
    registeredCount: 0,
    ticketTypes: [
      {
        id: `tkt_${Date.now()}`,
        name: body.ticketName?.trim() || (price > 0 ? 'Standard Entry' : 'Free Community Pass'),
        price,
        totalSeats: capacity,
        soldSeats: 0,
      },
    ],
    registrationDeadline: body.date,
  };

  db.events.unshift(newEvent);
  if (user && !user.roles.includes('organiser')) user.roles.push('organiser');
  store.logAudit(user?.id || 'system', 'EVENT_CREATED', newEvent.id);
  store.save();
  res.status(201).json({ event: newEvent });
});

app.post('/api/v1/events/:id/register', (req, res) => {
  const user = getCurrentUser(req);
  const db = store.getState();
  const event = db.events.find((e) => e.id === req.params.id);
  if (!event) return res.status(404).json({ error: 'Event not found.' });

  const { ticketTypeId, quantity } = req.body as { ticketTypeId: string; quantity: number };
  const qty = Math.max(1, Math.min(10, Number(quantity) || 1));
  const ticket = event.ticketTypes.find((t) => t.id === ticketTypeId) ?? event.ticketTypes[0];

  if (!ticket || ticket.soldSeats + qty > ticket.totalSeats) {
    return res.status(409).json({ error: 'Requested number of seats exceeds remaining availability.' });
  }

  ticket.soldSeats += qty;
  event.registeredCount += qty;
  const totalPaid = ticket.price * qty;

  const registration = {
    id: `reg_${Date.now()}`,
    eventId: event.id,
    eventTitle: event.title,
    eventDate: event.date,
    eventTime: `${event.startTime} – ${event.endTime}`,
    eventVenue: `${event.venue}, ${event.city}`,
    userId: user?.id || 'user_demo_1',
    attendeeName: user?.name || 'Guest Attendee',
    ticketTypeId: ticket.id,
    ticketTypeName: ticket.name,
    quantity: qty,
    totalPaid,
    qrCodeToken: `MYR-TKT-${event.id.toUpperCase()}-${Math.floor(1000 + Math.random() * 8999)}`,
    checkedIn: false,
    createdAt: new Date().toISOString(),
  };

  db.eventRegistrations.unshift(registration);
  if (user) {
    store.addNotification(
      user.id,
      'event',
      `Event Ticket Ready · ${event.title}`,
      `${qty} × ${ticket.name} confirmed. Ticket ID: ${registration.qrCodeToken}.`
    );
  }
  store.save();
  res.status(201).json({ registration, event });
});

app.post('/api/v1/events/tickets/:token/check-in', (req, res) => {
  const db = store.getState();
  const reg = db.eventRegistrations.find((r) => r.qrCodeToken === req.params.token);
  if (!reg) return res.status(404).json({ error: 'Ticket token not found.' });
  reg.checkedIn = !reg.checkedIn;
  reg.checkedInAt = reg.checkedIn ? new Date().toISOString() : undefined;
  store.save();
  res.json({ registration: reg });
});

// 8. Learning & Courses
app.get('/api/v1/courses', (req, res) => {
  const user = getCurrentUser(req);
  const db = store.getState();
  const enrolments = db.enrolments.filter((e) => e.userId === user?.id);
  res.json({ courses: db.courses, enrolments });
});

app.post('/api/v1/courses', (req, res) => {
  const user = getCurrentUser(req);
  const db = store.getState();
  const { title, category, religionId, format, level, language, durationLabel, price, description, lessonTitle } = req.body;
  if (!title || !description) {
    return res.status(400).json({ error: 'Course title and description are required.' });
  }
  const rel = db.config.religions.find((r) => r.id === religionId) ?? db.config.religions[0];
  const course: Course = {
    id: `crs_${Date.now()}`,
    instructorId: user?.id || 'user_demo_1',
    instructorName: user?.name || 'Community Educator',
    title: String(title).trim(),
    category: category || 'Religious education',
    religionId: rel.id,
    religionName: rel.name,
    traditionName: rel.traditions[0]?.name || 'General',
    format: format || 'recorded',
    level: level || 'Beginner',
    language: language || 'English',
    durationLabel: durationLabel || '2 weeks · 2 modules',
    price: Number(price) || 0,
    certificateAvailable: true,
    scheduleLabel: format === 'live' ? 'Weekends · 9:00 AM IST' : 'Self-paced access',
    imageKey: 'study_desk',
    description: String(description).trim(),
    enrolledCount: 0,
    modules: [
      {
        id: `mod_${Date.now()}`,
        title: 'Module 1: Core Foundations',
        lessons: [
          {
            id: `les_${Date.now()}`,
            title: String(lessonTitle || 'Welcome & Syllabus Orientation'),
            durationMinutes: 20,
            type: format === 'live' ? 'live' : 'video',
            freePreview: true,
            summary: 'Foundational orientation and downloadable reading notes.',
          },
        ],
      },
    ],
  };
  db.courses.unshift(course);
  if (user && !user.roles.includes('instructor')) user.roles.push('instructor');
  store.save();
  res.status(201).json({ course });
});

app.post('/api/v1/courses/:id/enrol', (req, res) => {
  const user = getCurrentUser(req);
  const db = store.getState();
  const course = db.courses.find((c) => c.id === req.params.id);
  if (!course) return res.status(404).json({ error: 'Course not found.' });

  const existing = db.enrolments.find(
    (e) => e.courseId === course.id && e.userId === (user?.id || 'user_demo_1')
  );
  if (existing) return res.json({ enrolment: existing, course });

  const enrolment = {
    id: `enr_${Date.now()}`,
    courseId: course.id,
    userId: user?.id || 'user_demo_1',
    completedLessonIds: [],
    progressPercent: 0,
    certificateIssued: false,
    enrolledAt: new Date().toISOString(),
  };
  db.enrolments.unshift(enrolment);
  course.enrolledCount += 1;
  if (user) {
    store.addNotification(
      user.id,
      'course',
      `Enrolled · ${course.title}`,
      'All course modules and downloadable resources are now unlocked.'
    );
  }
  store.save();
  res.status(201).json({ enrolment, course });
});

app.post('/api/v1/courses/:id/lessons/:lessonId/complete', (req, res) => {
  const user = getCurrentUser(req);
  const db = store.getState();
  const course = db.courses.find((c) => c.id === req.params.id);
  if (!course) return res.status(404).json({ error: 'Course not found.' });
  const enrolment = db.enrolments.find(
    (e) => e.courseId === course.id && e.userId === (user?.id || 'user_demo_1')
  );
  if (!enrolment) return res.status(403).json({ error: 'Please enrol in this course first.' });

  if (!enrolment.completedLessonIds.includes(req.params.lessonId)) {
    enrolment.completedLessonIds.push(req.params.lessonId);
  }
  const totalLessons = course.modules.reduce((sum, m) => sum + m.lessons.length, 0);
  enrolment.progressPercent =
    totalLessons > 0
      ? Math.round((enrolment.completedLessonIds.length / totalLessons) * 100)
      : 100;

  if (enrolment.progressPercent >= 100 && course.certificateAvailable && !enrolment.certificateIssued) {
    enrolment.certificateIssued = true;
    enrolment.certificateCode = `MYR-CERT-${Math.floor(100000 + Math.random() * 899999)}`;
  }
  store.save();
  res.json({ enrolment });
});

// 9. Materials & Preparation Checklists
app.get('/api/v1/checklists', (req, res) => {
  const user = getCurrentUser(req);
  const db = store.getState();
  const userId = user?.id || 'user_demo_1';
  const checkedMap: Record<string, string[]> = {};
  for (const chk of db.checklists) {
    checkedMap[chk.id] = db.userChecklistChecked[`${userId}:${chk.id}`] || [];
  }
  res.json({ checklists: db.checklists, checkedMap });
});

app.post('/api/v1/checklists/:id/toggle', (req, res) => {
  const user = getCurrentUser(req);
  const db = store.getState();
  const userId = user?.id || 'user_demo_1';
  const key = `${userId}:${req.params.id}`;
  const { itemId } = req.body as { itemId: string };
  const current = db.userChecklistChecked[key] || [];
  db.userChecklistChecked[key] = current.includes(itemId)
    ? current.filter((id) => id !== itemId)
    : [...current, itemId];
  store.save();
  res.json({ checkedItemIds: db.userChecklistChecked[key] });
});

app.post('/api/v1/checklists/:id/items', (req, res) => {
  const db = store.getState();
  const chk = db.checklists.find((c) => c.id === req.params.id);
  if (!chk) return res.status(404).json({ error: 'Checklist not found.' });
  const { name, quantity, unit, mandatory, instructions, category } = req.body;
  if (!name) return res.status(400).json({ error: 'Item name is required.' });
  chk.items.push({
    id: `ci_${Date.now()}`,
    name: String(name).trim(),
    quantity: String(quantity || '1'),
    unit: String(unit || 'unit'),
    mandatory: Boolean(mandatory),
    instructions: String(instructions || 'Prepared ahead of ceremony.'),
    category: String(category || 'Custom Addition'),
  });
  store.save();
  res.status(201).json({ checklist: chk });
});

// 10. Religious Calendar & Family Reminders
app.get('/api/v1/calendar', (req, res) => {
  const user = getCurrentUser(req);
  const db = store.getState();
  const reminders = db.reminders.filter((r) => r.userId === user?.id);
  res.json({ observances: db.calendar, reminders });
});

app.post('/api/v1/calendar/reminders', (req, res) => {
  const user = getCurrentUser(req);
  const db = store.getState();
  const { title, date, familyMemberName, notes } = req.body;
  if (!title || !date) {
    return res.status(400).json({ error: 'Reminder title and date are required.' });
  }
  const rem = {
    id: `rem_${Date.now()}`,
    userId: user?.id || 'user_demo_1',
    title: String(title).trim(),
    date: String(date),
    familyMemberName: familyMemberName ? String(familyMemberName).trim() : undefined,
    notes: String(notes || '').trim(),
  };
  db.reminders.unshift(rem);
  store.save();
  res.status(201).json({ reminder: rem });
});

app.delete('/api/v1/calendar/reminders/:id', (req, res) => {
  const db = store.getState();
  db.reminders = db.reminders.filter((r) => r.id !== req.params.id);
  store.save();
  res.json({ deleted: true });
});

// 11. Chat & Communication
app.get('/api/v1/conversations', (req, res) => {
  const user = getCurrentUser(req);
  const db = store.getState();
  const conversations = db.conversations.filter(
    (c) => c.customerId === user?.id || c.practitionerId === 'prac_1'
  );
  res.json({ conversations });
});

app.post('/api/v1/conversations', (req, res) => {
  const user = getCurrentUser(req);
  const db = store.getState();
  const { practitionerId, subject, initialMessage } = req.body as {
    practitionerId: string;
    subject?: string;
    initialMessage?: string;
  };
  const prac = db.practitioners.find((p) => p.id === practitionerId);
  if (!prac) return res.status(404).json({ error: 'Practitioner not found.' });

  let conv = db.conversations.find(
    (c) => c.customerId === (user?.id || 'user_demo_1') && c.practitionerId === prac.id
  );
  if (!conv) {
    conv = {
      id: `conv_${Date.now()}`,
      customerId: user?.id || 'user_demo_1',
      customerName: user?.name || 'Customer',
      practitionerId: prac.id,
      practitionerName: prac.name,
      practitionerTitle: prac.title,
      practitionerImageKey: prac.imageKey,
      subject: subject || `Inquiry with ${prac.name}`,
      blocked: false,
      reported: false,
      messages: [],
    };
    db.conversations.unshift(conv);
  }
  if (initialMessage?.trim()) {
    conv.messages.push({
      id: `msg_${Date.now()}`,
      conversationId: conv.id,
      senderId: user?.id || 'user_demo_1',
      senderName: user?.name || 'Customer',
      text: initialMessage.trim(),
      timestamp: new Date().toISOString(),
      read: true,
    });
  }
  store.save();
  res.status(201).json({ conversation: conv });
});

app.post('/api/v1/conversations/:id/messages', (req, res) => {
  const user = getCurrentUser(req);
  const db = store.getState();
  const conv = db.conversations.find((c) => c.id === req.params.id);
  if (!conv) return res.status(404).json({ error: 'Conversation not found.' });
  if (conv.blocked) return res.status(403).json({ error: 'This conversation is blocked.' });

  const { text, attachmentName, attachmentType } = req.body as {
    text: string;
    attachmentName?: string;
    attachmentType?: 'image' | 'pdf';
  };
  if (!text?.trim() && !attachmentName) {
    return res.status(400).json({ error: 'Message text or attachment is required.' });
  }

  const msg = {
    id: `msg_${Date.now()}`,
    conversationId: conv.id,
    senderId: user?.id || 'user_demo_1',
    senderName: user?.name || 'Customer',
    text: text?.trim() || 'Shared an attachment.',
    attachmentName,
    attachmentType,
    timestamp: new Date().toISOString(),
    read: true,
  };
  conv.messages.push(msg);
  store.save();
  res.status(201).json({ message: msg, conversation: conv });
});

app.patch('/api/v1/conversations/:id/moderate', (req, res) => {
  const db = store.getState();
  const conv = db.conversations.find((c) => c.id === req.params.id);
  if (!conv) return res.status(404).json({ error: 'Conversation not found.' });
  const { action } = req.body as { action: 'block' | 'unblock' | 'report' };
  if (action === 'block') conv.blocked = true;
  if (action === 'unblock') conv.blocked = false;
  if (action === 'report') conv.reported = true;
  store.save();
  res.json({ conversation: conv });
});

// 12. Notifications
app.get('/api/v1/notifications', (req, res) => {
  const user = getCurrentUser(req);
  const db = store.getState();
  const notifications = db.notifications.filter((n) => n.userId === user?.id);
  res.json({ notifications });
});

app.post('/api/v1/notifications/read-all', (req, res) => {
  const user = getCurrentUser(req);
  const db = store.getState();
  db.notifications.forEach((n) => {
    if (n.userId === user?.id) n.read = true;
  });
  store.save();
  res.json({ ok: true });
});

// =========================================================================
// VITE DEV / PRODUCTION STATIC SERVING
// =========================================================================
async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output missing. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MY RITUALS server listening on http://localhost:${PORT}`);
  });
}

startServer();
