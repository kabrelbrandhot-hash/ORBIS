export type VoiceMode = 'standby' | 'listening' | 'thinking' | 'speaking';
export type ThemeMode = 'jarvis' | 'light' | 'dark';
export type VoiceGender = 'male' | 'female';

export interface OrbisSettings {
  userName: string;
  voiceGender: VoiceGender;
  wakeWordEnabled: boolean;
  theme: ThemeMode;
  voiceOutputEnabled: boolean;
}

export type OrbisIntentType =
  | 'calendar_list'
  | 'calendar_create'
  | 'contact_call'
  | 'contact_phone'
  | 'drive_search'
  | 'drive_recent'
  | 'maps_search'
  | 'maps_directions'
  | 'messages_list'
  | 'message_send'
  | 'theme_change'
  | 'reminder_create'
  | 'alarm_create'
  | 'weather_query'
  | 'note_create'
  | 'note_list'
  | 'web_search'
  | 'general_reply';

export interface InterpretedCommand {
  intent: OrbisIntentType;
  reply: string;
  calendarScope?: 'today' | 'tomorrow' | 'week';
  eventTitle?: string;
  eventDate?: string; // YYYY-MM-DD
  eventStartTime?: string; // HH:mm
  eventDurationMinutes?: number;
  contactQuery?: string;
  driveQuery?: string;
  mapsQuery?: string;
  destinationQuery?: string;
  messageQuery?: string;
  recipientQuery?: string;
  messageSubject?: string;
  messageBody?: string;
  themeTarget?: ThemeMode;
  reminderText?: string;
  reminderTime?: string; // HH:mm
  reminderDate?: string; // YYYY-MM-DD
  weatherCity?: string;
  weatherDay?: 'today' | 'tomorrow';
  noteText?: string;
  searchQuery?: string;
}

export interface CalendarEventItem {
  id: string;
  summary: string;
  start: string;
  end: string;
  location?: string;
  htmlLink?: string;
  isAllDay: boolean;
}

export interface ContactItem {
  resourceName: string;
  displayName: string;
  phoneNumbers: string[];
  emails: string[];
  photoUrl?: string;
}

export interface DriveFileItem {
  id: string;
  name: string;
  mimeType: string;
  modifiedTime?: string;
  webViewLink?: string;
  iconLink?: string;
  size?: string;
}

export interface MessageItem {
  id: string;
  threadId?: string;
  from: string;
  subject: string;
  snippet: string;
  date: string;
  unread: boolean;
}

export interface NearbyPlace {
  id: string;
  name: string;
  address: string;
  lat: number;
  lon: number;
  distanceMeters?: number;
  mapsUrl: string;
  directionsUrl: string;
}

export interface ReminderItem {
  id: string;
  kind: 'reminder' | 'alarm';
  text: string;
  time: string; // HH:mm
  date: string; // YYYY-MM-DD
  enabled: boolean;
  triggered: boolean;
  createdAt: string;
}

export interface NoteItem {
  id: string;
  text: string;
  createdAt: string;
}

export interface WeatherInfo {
  city: string;
  country?: string;
  dayLabel: string;
  temperature: number;
  tempMin?: number;
  tempMax?: number;
  humidity?: number;
  windKmh?: number;
  precipitationProb?: number;
  description: string;
}

export interface SearchSource {
  url: string;
  title?: string;
}

export interface ConversationEntry {
  id: string;
  role: 'user' | 'orbis';
  text: string;
  timestamp: string;
  createdAtIso?: string;
  highlight?: string;
  events?: CalendarEventItem[];
  contacts?: ContactItem[];
  driveFiles?: DriveFileItem[];
  messages?: MessageItem[];
  places?: NearbyPlace[];
  weather?: WeatherInfo;
  notes?: NoteItem[];
  reminders?: ReminderItem[];
  sources?: SearchSource[];
  mapsSearchUrl?: string;
  mapsDirectionsUrl?: string;
  mapsQuery?: string;
  needsGoogleSignIn?: boolean;
  actionTag?: string;
  isError?: boolean;
}

export type PendingAction =
  | {
      type: 'create_event';
      title: string;
      date: string; // YYYY-MM-DD
      startTime: string; // HH:mm
      durationMinutes: number;
    }
  | {
      type: 'send_message';
      recipientName: string;
      recipientEmail: string;
      subject: string;
      body: string;
    }
  | {
      type: 'call_contact';
      contactName: string;
      phoneNumber: string;
    };

export type AppTab = 'home' | 'voice' | 'day' | 'history' | 'settings';
export type DayFilter =
  | 'all'
  | 'calendar'
  | 'contacts'
  | 'drive'
  | 'messages'
  | 'maps'
  | 'reminders'
  | 'notes';
