import type {
  ConversationEntry,
  NoteItem,
  OrbisSettings,
  ReminderItem,
} from '../types/orbis';

const KEYS = {
  settings: 'orbis_settings_v1',
  history: 'orbis_history_v1',
  reminders: 'orbis_reminders_v1',
  notes: 'orbis_notes_v1',
  trialStart: 'orbis_trial_started_at_v1',
} as const;

export const TRIAL_DURATION_DAYS = 3;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

export const DEFAULT_SETTINGS: OrbisSettings = {
  userName: 'ST',
  voiceGender: 'male',
  wakeWordEnabled: true,
  theme: 'jarvis',
  voiceOutputEnabled: true,
};

function safeReadJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWriteJson(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage quota errors
  }
}

export function loadSettings(): OrbisSettings {
  const stored = safeReadJson<Partial<OrbisSettings>>(KEYS.settings, {});
  return {
    userName: stored.userName?.trim() || DEFAULT_SETTINGS.userName,
    voiceGender: stored.voiceGender === 'female' ? 'female' : 'male',
    wakeWordEnabled: stored.wakeWordEnabled !== false,
    theme:
      stored.theme === 'light' || stored.theme === 'dark' || stored.theme === 'jarvis'
        ? stored.theme
        : DEFAULT_SETTINGS.theme,
    voiceOutputEnabled: stored.voiceOutputEnabled !== false,
  };
}

export function saveSettings(settings: OrbisSettings): void {
  safeWriteJson(KEYS.settings, settings);
}

export function loadHistory(): ConversationEntry[] {
  const items = safeReadJson<ConversationEntry[]>(KEYS.history, []);
  return Array.isArray(items) ? items : [];
}

export function saveHistory(items: ConversationEntry[]): void {
  safeWriteJson(KEYS.history, items.slice(-150));
}

export function clearHistoryStorage(): void {
  try {
    window.localStorage.removeItem(KEYS.history);
  } catch {
    // ignore
  }
}

export function loadReminders(): ReminderItem[] {
  const items = safeReadJson<ReminderItem[]>(KEYS.reminders, []);
  return Array.isArray(items) ? items : [];
}

export function saveReminders(items: ReminderItem[]): void {
  safeWriteJson(KEYS.reminders, items.slice(0, 100));
}

export function loadNotes(): NoteItem[] {
  const items = safeReadJson<NoteItem[]>(KEYS.notes, []);
  return Array.isArray(items) ? items : [];
}

export function saveNotes(items: NoteItem[]): void {
  safeWriteJson(KEYS.notes, items.slice(0, 200));
}

export function getTrialStatus(): {
  startedAt: number;
  elapsedDays: number;
  daysRemaining: number;
  expired: boolean;
} {
  let startedAt = Date.now();
  try {
    const raw = window.localStorage.getItem(KEYS.trialStart);
    if (raw && Number.isFinite(Number(raw)) && Number(raw) > 0) {
      startedAt = Number(raw);
    } else {
      window.localStorage.setItem(KEYS.trialStart, String(startedAt));
    }
  } catch {
    // ignore
  }

  const elapsedMs = Math.max(0, Date.now() - startedAt);
  const elapsedDays = elapsedMs / MS_PER_DAY;
  const daysRemaining = Math.max(0, Math.ceil(TRIAL_DURATION_DAYS - elapsedDays));
  const expired = elapsedMs >= TRIAL_DURATION_DAYS * MS_PER_DAY;
  return { startedAt, elapsedDays, daysRemaining, expired };
}
