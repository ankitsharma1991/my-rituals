export type UserRole = 'customer' | 'practitioner' | 'organiser' | 'instructor';

export type BookingMode =
  | 'customer_home'
  | 'venue'
  | 'practitioner_location'
  | 'online';

export type BookingStatus =
  | 'pending_payment'
  | 'payment_failed'
  | 'awaiting_acceptance'
  | 'confirmed'
  | 'in_progress'
  | 'completed'
  | 'cancellation_requested'
  | 'cancelled'
  | 'refunded';

export interface TraditionConfig {
  id: string;
  name: string;
  regionalNotes: string;
}

export interface ReligionConfig {
  id: string;
  name: string;
  slug: string;
  description: string;
  traditions: TraditionConfig[];
  terminology: {
    practitionerTitleLabel: string;
    materialsLabel: string;
    observanceLabel: string;
  };
}

export interface CategoryConfig {
  id: string;
  name: string;
  slug: string;
  group: 'practitioners' | 'services' | 'events' | 'learning' | 'materials' | 'wellness';
  applicableReligions: string[] | 'all';
}

export interface LanguageConfig {
  code: string;
  name: string;
  nativeName: string;
  rtl: boolean;
  active: boolean;
}

export interface CouponConfig {
  code: string;
  description: string;
  discountType: 'percent' | 'flat';
  value: number;
  minAmount: number;
}

export interface AppConfig {
  appName: string;
  tagline: string;
  religions: ReligionConfig[];
  categories: CategoryConfig[];
  languages: LanguageConfig[];
  coupons: CouponConfig[];
  cancellationPolicySummary: string;
}

export interface Address {
  id: string;
  label: string;
  line1: string;
  city: string;
  pinCode: string;
}

export interface FamilyMember {
  id: string;
  name: string;
  relation: string;
  birthDate?: string;
  communityNote?: string;
}

export interface ConsentRecord {
  id: string;
  purpose: string;
  granted: boolean;
  timestamp: string;
}

export interface UserProfile {
  id: string;
  firebaseUid?: string;
  authProvider?: 'otp' | 'google';
  name: string;
  phone: string;
  email: string;
  roles: UserRole[];
  activeRole: UserRole;
  selectedReligions: string[];
  selectedTraditions: string[];
  preferredLanguage: string;
  city: string;
  pinCode: string;
  addresses: Address[];
  familyMembers: FamilyMember[];
  favouritePractitionerIds: string[];
  favouriteServiceIds: string[];
  notificationPrefs: {
    push: boolean;
    sms: boolean;
    email: boolean;
    whatsapp: boolean;
  };
  consentHistory: ConsentRecord[];
  onboardingComplete: boolean;
}

export interface Qualification {
  id: string;
  name: string;
  institution: string;
  specialisation: string;
  year: number;
  verified: boolean;
}

export interface AvailabilitySlotGroup {
  date: string;
  slots: string[];
}

export interface Practitioner {
  id: string;
  userId: string;
  name: string;
  title: string;
  religionIds: string[];
  traditionIds: string[];
  verified: boolean;
  verificationStatus: 'verified' | 'pending_review' | 'unverified';
  city: string;
  pinCode: string;
  distanceKm: number;
  experienceYears: number;
  languages: string[];
  rating: number;
  reviewCount: number;
  bio: string;
  expertise: string[];
  qualifications: Qualification[];
  availability: AvailabilitySlotGroup[];
  imageKey: string;
  commissionRate: number;
  startingPrice: number;
}

export interface RitualService {
  id: string;
  practitionerId: string;
  practitionerName: string;
  practitionerTitle: string;
  title: string;
  description: string;
  religionId: string;
  religionName: string;
  traditionId: string;
  traditionName: string;
  categoryId: string;
  categoryName: string;
  durationMinutes: number;
  basePrice: number;
  modes: BookingMode[];
  preparationInstructions: string;
  checklistId: string;
  rating: number;
  popular: boolean;
}

export interface BookingStatusEvent {
  status: BookingStatus;
  timestamp: string;
  note: string;
}

export interface Booking {
  id: string;
  receiptNumber: string;
  customerId: string;
  customerName: string;
  forFamilyMemberId?: string;
  forFamilyMemberName?: string;
  practitionerId: string;
  practitionerName: string;
  practitionerTitle: string;
  serviceId: string;
  serviceTitle: string;
  religionName: string;
  mode: BookingMode;
  address: string;
  date: string;
  timeSlot: string;
  notes: string;
  status: BookingStatus;
  baseAmount: number;
  modeFee: number;
  discountAmount: number;
  couponCode?: string;
  commissionAmount: number;
  practitionerSettlement: number;
  totalAmount: number;
  paymentStatus: 'unpaid' | 'paid' | 'failed' | 'refunded';
  paymentMethod?: string;
  transactionId?: string;
  createdAt: string;
  statusHistory: BookingStatusEvent[];
  reviewed: boolean;
}

export interface EventTicketType {
  id: string;
  name: string;
  price: number;
  totalSeats: number;
  soldSeats: number;
}

export interface CommunityEvent {
  id: string;
  organiserId: string;
  organiserName: string;
  title: string;
  category: string;
  religionId: string;
  religionName: string;
  traditionName: string;
  description: string;
  imageKey: string;
  date: string;
  startTime: string;
  endTime: string;
  venue: string;
  city: string;
  mode: 'offline' | 'online' | 'hybrid';
  guests: string[];
  capacity: number;
  registeredCount: number;
  ticketTypes: EventTicketType[];
  registrationDeadline: string;
}

export interface EventRegistration {
  id: string;
  eventId: string;
  eventTitle: string;
  eventDate: string;
  eventTime: string;
  eventVenue: string;
  userId: string;
  attendeeName: string;
  ticketTypeId: string;
  ticketTypeName: string;
  quantity: number;
  totalPaid: number;
  qrCodeToken: string;
  checkedIn: boolean;
  checkedInAt?: string;
  createdAt: string;
}

export interface CourseLesson {
  id: string;
  title: string;
  durationMinutes: number;
  type: 'video' | 'live' | 'reading';
  freePreview: boolean;
  summary: string;
}

export interface CourseModule {
  id: string;
  title: string;
  lessons: CourseLesson[];
}

export interface Course {
  id: string;
  instructorId: string;
  instructorName: string;
  title: string;
  category: string;
  religionId: string;
  religionName: string;
  traditionName: string;
  format: 'recorded' | 'live' | 'one_to_one' | 'workshop';
  level: 'Beginner' | 'Intermediate' | 'All Levels';
  language: string;
  durationLabel: string;
  price: number;
  certificateAvailable: boolean;
  scheduleLabel: string;
  imageKey: string;
  description: string;
  modules: CourseModule[];
  enrolledCount: number;
}

export interface Enrolment {
  id: string;
  courseId: string;
  userId: string;
  completedLessonIds: string[];
  progressPercent: number;
  certificateIssued: boolean;
  certificateCode?: string;
  enrolledAt: string;
}

export interface ChecklistItem {
  id: string;
  name: string;
  quantity: string;
  unit: string;
  mandatory: boolean;
  instructions: string;
  category: string;
}

export interface ChecklistTemplate {
  id: string;
  title: string;
  moduleLabel: string;
  religionId: string;
  religionName: string;
  traditionName: string;
  serviceId?: string;
  items: ChecklistItem[];
}

export interface CalendarObservance {
  id: string;
  title: string;
  date: string;
  religionId: string;
  religionName: string;
  region: string;
  description: string;
  calendarSystem: string;
  observanceType: string;
}

export interface PersonalReminder {
  id: string;
  userId: string;
  title: string;
  date: string;
  familyMemberName?: string;
  notes: string;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  senderId: string;
  senderName: string;
  text: string;
  attachmentName?: string;
  attachmentType?: 'image' | 'pdf';
  timestamp: string;
  read: boolean;
}

export interface Conversation {
  id: string;
  customerId: string;
  customerName: string;
  practitionerId: string;
  practitionerName: string;
  practitionerTitle: string;
  practitionerImageKey: string;
  bookingId?: string;
  subject: string;
  blocked: boolean;
  reported: boolean;
  messages: ChatMessage[];
}

export interface Review {
  id: string;
  bookingId: string;
  serviceId: string;
  serviceTitle: string;
  practitionerId: string;
  customerId: string;
  customerName: string;
  ratings: {
    professionalism: number;
    punctuality: number;
    communication: number;
    serviceQuality: number;
    overall: number;
  };
  comment: string;
  practitionerReply?: string;
  createdAt: string;
}

export interface AppNotification {
  id: string;
  userId: string;
  type:
    | 'booking'
    | 'payment'
    | 'event'
    | 'course'
    | 'calendar'
    | 'message';
  title: string;
  body: string;
  timestamp: string;
  read: boolean;
}
