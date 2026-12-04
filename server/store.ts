import fs from 'fs';
import path from 'path';
import type {
  AppConfig,
  AppNotification,
  Booking,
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
} from '../src/types/rituals';
import {
  APP_CONFIG,
  SEED_BOOKINGS,
  SEED_CALENDAR,
  SEED_CHECKLISTS,
  SEED_CONVERSATIONS,
  SEED_COURSES,
  SEED_ENROLMENTS,
  SEED_EVENTS,
  SEED_NOTIFICATIONS,
  SEED_PRACTITIONERS,
  SEED_REGISTRATIONS,
  SEED_REMINDERS,
  SEED_REVIEWS,
  SEED_SERVICES,
  SEED_USERS,
} from './seed';

export interface DatabaseState {
  config: AppConfig;
  users: UserProfile[];
  practitioners: Practitioner[];
  services: RitualService[];
  bookings: Booking[];
  events: CommunityEvent[];
  eventRegistrations: EventRegistration[];
  courses: Course[];
  enrolments: Enrolment[];
  checklists: ChecklistTemplate[];
  userChecklistChecked: Record<string, string[]>; // key: `${userId}:${checklistId}` -> checked item ids
  calendar: CalendarObservance[];
  reminders: PersonalReminder[];
  conversations: Conversation[];
  reviews: Review[];
  notifications: AppNotification[];
  otpRequests: Record<string, { code: string; expiresAt: number }>;
  auditLogs: { id: string; actorId: string; action: string; target: string; timestamp: string }[];
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const DATA_FILE = path.join(DATA_DIR, 'my_rituals_store.json');

function createInitialState(): DatabaseState {
  return {
    config: structuredClone(APP_CONFIG),
    users: structuredClone(SEED_USERS),
    practitioners: structuredClone(SEED_PRACTITIONERS),
    services: structuredClone(SEED_SERVICES),
    bookings: structuredClone(SEED_BOOKINGS),
    events: structuredClone(SEED_EVENTS),
    eventRegistrations: structuredClone(SEED_REGISTRATIONS),
    courses: structuredClone(SEED_COURSES),
    enrolments: structuredClone(SEED_ENROLMENTS),
    checklists: structuredClone(SEED_CHECKLISTS),
    userChecklistChecked: {
      'user_demo_1:chk_1': ['ci_1', 'ci_2'],
    },
    calendar: structuredClone(SEED_CALENDAR),
    reminders: structuredClone(SEED_REMINDERS),
    conversations: structuredClone(SEED_CONVERSATIONS),
    reviews: structuredClone(SEED_REVIEWS),
    notifications: structuredClone(SEED_NOTIFICATIONS),
    otpRequests: {},
    auditLogs: [],
  };
}

class RitualStore {
  private state: DatabaseState;

  constructor() {
    this.state = this.load();
  }

  private load(): DatabaseState {
    try {
      if (fs.existsSync(DATA_FILE)) {
        const raw = fs.readFileSync(DATA_FILE, 'utf-8');
        const parsed = JSON.parse(raw) as DatabaseState;
        if (parsed && Array.isArray(parsed.users) && parsed.config) {
          return parsed;
        }
      }
    } catch (err) {
      console.warn('Resetting store due to read issue:', err);
    }
    const fresh = createInitialState();
    this.persist(fresh);
    return fresh;
  }

  public getState(): DatabaseState {
    return this.state;
  }

  public save(): void {
    this.persist(this.state);
  }

  public logAudit(actorId: string, action: string, target: string): void {
    this.state.auditLogs.unshift({
      id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      actorId,
      action,
      target,
      timestamp: new Date().toISOString(),
    });
    if (this.state.auditLogs.length > 200) {
      this.state.auditLogs.length = 200;
    }
  }

  public addNotification(
    userId: string,
    type: AppNotification['type'],
    title: string,
    body: string
  ): void {
    this.state.notifications.unshift({
      id: `not_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      userId,
      type,
      title,
      body,
      timestamp: new Date().toISOString(),
      read: false,
    });
  }

  private persist(state: DatabaseState): void {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      const tmp = `${DATA_FILE}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(state, null, 2), 'utf-8');
      fs.renameSync(tmp, DATA_FILE);
    } catch (err) {
      console.error('Failed to persist store:', err);
    }
  }
}

export const store = new RitualStore();
