import type {
  AppConfig,
  AppNotification,
  Booking,
  BookingMode,
  CalendarObservance,
  ChecklistTemplate,
  CommunityEvent,
  Conversation,
  Course,
  Enrolment,
  EventRegistration,
  PersonalReminder,
  Practitioner,
  Review,
  RitualService,
  UserProfile,
  UserRole,
} from '../types/rituals';

const USER_STORAGE_KEY = 'my_rituals_user_id';

export function getStoredUserId(): string {
  try {
    return localStorage.getItem(USER_STORAGE_KEY) || 'user_demo_1';
  } catch {
    return 'user_demo_1';
  }
}

export function setStoredUserId(id: string): void {
  try {
    localStorage.setItem(USER_STORAGE_KEY, id);
  } catch {
    // ignore storage errors
  }
}

async function request<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers || {});
  headers.set('x-user-id', getStoredUserId());
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(url, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const api = {
  getConfig: () => request<{ config: AppConfig }>('/api/v1/config'),

  sendOtp: (phone: string) =>
    request<{ sent: boolean; phone: string; demoOtpHint: string; message: string }>(
      '/api/v1/auth/send-otp',
      { method: 'POST', body: JSON.stringify({ phone }) }
    ),

  verifyOtp: (payload: {
    phone: string;
    code: string;
    name?: string;
    email?: string;
    roles?: UserRole[];
  }) =>
    request<{ user: UserProfile; token: string }>('/api/v1/auth/verify-otp', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  googleAuth: (payload: { idToken: string; roles?: UserRole[] }) =>
    request<{ user: UserProfile; token: string; isNewUser: boolean }>(
      '/api/v1/auth/google',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  getMe: () => request<{ user: UserProfile }>('/api/v1/user/me'),

  updatePreferences: (payload: Partial<UserProfile> & { consentNote?: string }) =>
    request<{ user: UserProfile }>('/api/v1/user/preferences', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  switchRole: (role: UserRole) =>
    request<{ user: UserProfile }>('/api/v1/user/active-role', {
      method: 'POST',
      body: JSON.stringify({ role }),
    }),

  addAddress: (payload: { label: string; line1: string; city: string; pinCode: string }) =>
    request<{ user: UserProfile }>('/api/v1/user/addresses', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  addFamilyMember: (payload: {
    name: string;
    relation: string;
    birthDate?: string;
    communityNote?: string;
  }) =>
    request<{ user: UserProfile }>('/api/v1/user/family', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  removeFamilyMember: (id: string) =>
    request<{ user: UserProfile }>(`/api/v1/user/family/${id}`, {
      method: 'DELETE',
    }),

  toggleFavourite: (type: 'practitioner' | 'service', targetId: string) =>
    request<{ user: UserProfile }>('/api/v1/user/favourites', {
      method: 'POST',
      body: JSON.stringify({ type, targetId }),
    }),

  deleteAccountData: () =>
    request<{ deleted: boolean; user?: UserProfile }>('/api/v1/user/account', {
      method: 'DELETE',
    }),

  getHome: (exploreAll = false) =>
    request<{
      personalisedFor: string[];
      exploreAll: boolean;
      categories: AppConfig['categories'];
      recommendedPractitioners: Practitioner[];
      popularServices: RitualService[];
      upcomingEvents: CommunityEvent[];
      learningCourses: Course[];
      checklists: ChecklistTemplate[];
      upcomingObservances: CalendarObservance[];
      popularInLocation: Practitioner[];
    }>(`/api/v1/home?exploreAll=${exploreAll}`),

  discover: (params: Record<string, string | number | boolean>) => {
    const sp = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== '') sp.set(k, String(v));
    });
    return request<{
      practitioners: Practitioner[];
      services: RitualService[];
      events: CommunityEvent[];
      courses: Course[];
    }>(`/api/v1/discover?${sp.toString()}`);
  },

  getPractitionerDetail: (id: string) =>
    request<{
      practitioner: Practitioner;
      services: RitualService[];
      reviews: Review[];
      availability: { date: string; slots: { time: string; available: boolean }[] }[];
    }>(`/api/v1/practitioners/${id}`),

  getPractitionerDashboard: () =>
    request<{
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
    }>('/api/v1/practitioner/dashboard'),

  createPractitionerService: (payload: {
    title: string;
    description: string;
    religionId: string;
    traditionId?: string;
    durationMinutes: number;
    basePrice: number;
    modes: BookingMode[];
    preparationInstructions: string;
  }) =>
    request<{ service: RitualService }>('/api/v1/practitioner/services', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  addPractitionerQualification: (payload: {
    name: string;
    institution: string;
    specialisation: string;
    year: number;
  }) =>
    request<{ practitioner: Practitioner }>('/api/v1/practitioner/qualifications', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  quoteBooking: (payload: {
    serviceId: string;
    mode: BookingMode;
    couponCode?: string;
  }) =>
    request<{
      baseAmount: number;
      modeFee: number;
      discountAmount: number;
      appliedCoupon?: string;
      totalAmount: number;
      couponValid: boolean;
    }>('/api/v1/bookings/quote', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getBookings: () => request<{ bookings: Booking[] }>('/api/v1/bookings'),

  createBooking: (payload: {
    serviceId: string;
    mode: BookingMode;
    address: string;
    date: string;
    timeSlot: string;
    notes?: string;
    couponCode?: string;
    forFamilyMemberId?: string;
  }) =>
    request<{ booking: Booking }>('/api/v1/bookings', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  payBooking: (
    id: string,
    payload: { paymentMethod: string; simulateOutcome?: 'success' | 'failure' }
  ) =>
    request<{ booking: Booking }>(`/api/v1/bookings/${id}/pay`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateBookingStatus: (
    id: string,
    payload: {
      action: 'accept' | 'reject' | 'complete' | 'cancel' | 'reschedule';
      newDate?: string;
      newTimeSlot?: string;
      reason?: string;
    }
  ) =>
    request<{ booking: Booking }>(`/api/v1/bookings/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  submitReview: (
    bookingId: string,
    payload: {
      ratings: {
        professionalism: number;
        punctuality: number;
        communication: number;
        serviceQuality: number;
        overall: number;
      };
      comment: string;
    }
  ) =>
    request<{ review: Review; booking: Booking }>(`/api/v1/bookings/${bookingId}/review`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getEvents: () =>
    request<{
      events: CommunityEvent[];
      myRegistrations: EventRegistration[];
      organisedEvents: CommunityEvent[];
    }>('/api/v1/events'),

  createEvent: (payload: {
    title: string;
    category: string;
    religionId: string;
    description: string;
    date: string;
    startTime: string;
    endTime: string;
    venue: string;
    city: string;
    mode: 'offline' | 'online' | 'hybrid';
    capacity: number;
    ticketPrice: number;
    ticketName: string;
  }) =>
    request<{ event: CommunityEvent }>('/api/v1/events', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  registerEvent: (eventId: string, payload: { ticketTypeId: string; quantity: number }) =>
    request<{ registration: EventRegistration; event: CommunityEvent }>(
      `/api/v1/events/${eventId}/register`,
      { method: 'POST', body: JSON.stringify(payload) }
    ),

  toggleTicketCheckIn: (token: string) =>
    request<{ registration: EventRegistration }>(
      `/api/v1/events/tickets/${encodeURIComponent(token)}/check-in`,
      { method: 'POST' }
    ),

  getCourses: () =>
    request<{ courses: Course[]; enrolments: Enrolment[] }>('/api/v1/courses'),

  createCourse: (payload: {
    title: string;
    category: string;
    religionId: string;
    format: 'recorded' | 'live' | 'one_to_one' | 'workshop';
    level: 'Beginner' | 'Intermediate' | 'All Levels';
    language: string;
    durationLabel: string;
    price: number;
    description: string;
    lessonTitle: string;
  }) =>
    request<{ course: Course }>('/api/v1/courses', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  enrolCourse: (courseId: string) =>
    request<{ enrolment: Enrolment; course: Course }>(`/api/v1/courses/${courseId}/enrol`, {
      method: 'POST',
    }),

  completeLesson: (courseId: string, lessonId: string) =>
    request<{ enrolment: Enrolment }>(
      `/api/v1/courses/${courseId}/lessons/${lessonId}/complete`,
      { method: 'POST' }
    ),

  getChecklists: () =>
    request<{ checklists: ChecklistTemplate[]; checkedMap: Record<string, string[]> }>(
      '/api/v1/checklists'
    ),

  toggleChecklistItem: (checklistId: string, itemId: string) =>
    request<{ checkedItemIds: string[] }>(`/api/v1/checklists/${checklistId}/toggle`, {
      method: 'POST',
      body: JSON.stringify({ itemId }),
    }),

  addChecklistItem: (
    checklistId: string,
    payload: {
      name: string;
      quantity: string;
      unit: string;
      mandatory: boolean;
      instructions: string;
      category: string;
    }
  ) =>
    request<{ checklist: ChecklistTemplate }>(`/api/v1/checklists/${checklistId}/items`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getCalendar: () =>
    request<{ observances: CalendarObservance[]; reminders: PersonalReminder[] }>(
      '/api/v1/calendar'
    ),

  addReminder: (payload: {
    title: string;
    date: string;
    familyMemberName?: string;
    notes: string;
  }) =>
    request<{ reminder: PersonalReminder }>('/api/v1/calendar/reminders', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteReminder: (id: string) =>
    request<{ deleted: boolean }>(`/api/v1/calendar/reminders/${id}`, {
      method: 'DELETE',
    }),

  getConversations: () =>
    request<{ conversations: Conversation[] }>('/api/v1/conversations'),

  startConversation: (payload: {
    practitionerId: string;
    subject?: string;
    initialMessage?: string;
  }) =>
    request<{ conversation: Conversation }>('/api/v1/conversations', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  sendMessage: (
    conversationId: string,
    payload: { text: string; attachmentName?: string; attachmentType?: 'image' | 'pdf' }
  ) =>
    request<{ conversation: Conversation }>(
      `/api/v1/conversations/${conversationId}/messages`,
      { method: 'POST', body: JSON.stringify(payload) }
    ),

  moderateConversation: (
    conversationId: string,
    action: 'block' | 'unblock' | 'report'
  ) =>
    request<{ conversation: Conversation }>(
      `/api/v1/conversations/${conversationId}/moderate`,
      { method: 'PATCH', body: JSON.stringify({ action }) }
    ),

  getNotifications: () =>
    request<{ notifications: AppNotification[] }>('/api/v1/notifications'),

  markNotificationsRead: () =>
    request<{ ok: boolean }>('/api/v1/notifications/read-all', { method: 'POST' }),
};
