import { useCallback, useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Bell,
  Calendar,
  CloudSun,
  History,
  Home,
  MessageSquare,
  Mic,
  Settings as SettingsIcon,
  StickyNote,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { ConfirmationSheet } from './components/ConfirmationSheet';
import { ConversationView } from './components/ConversationView';
import { HistoryView } from './components/HistoryView';
import { OrbisLogo, OrbisOrb } from './components/OrbisOrb';
import { EventRow } from './components/ResultCards';
import { SettingsView } from './components/SettingsView';
import { SignedOutScreen } from './components/SignedOutScreen';
import { WaveformBars } from './components/WaveformBars';
import { WorkspaceHub } from './components/WorkspaceHub';
import { buildWakeGreeting, playChime, useVoiceEngine } from './hooks/useVoiceEngine';
import { clearCachedToken, googleSignIn, initAuth, logout } from './services/auth';
import {
  createCalendarEvent,
  fetchCalendarEvents,
  fetchContacts,
  fetchRecentMessages,
  searchContacts,
  searchDriveFiles,
  sendGmailMessage,
  WorkspaceAuthError,
} from './services/workspace';
import type {
  AppTab,
  CalendarEventItem,
  ContactItem,
  ConversationEntry,
  DayFilter,
  DriveFileItem,
  InterpretedCommand,
  MessageItem,
  NearbyPlace,
  NoteItem,
  OrbisSettings,
  PendingAction,
  ReminderItem,
  SearchSource,
  ThemeMode,
  WeatherInfo,
} from './types/orbis';
import {
  formatClockFr,
  getDayBoundsIso,
  getTodayIsoDate,
  normalizeWakeTranscript,
} from './utils/format';
import {
  clearHistoryStorage,
  getTrialStatus,
  loadHistory,
  loadNotes,
  loadReminders,
  loadSettings,
  saveHistory,
  saveNotes,
  saveReminders,
  saveSettings,
} from './utils/storage';

function getBrowserLocation(): Promise<{ lat: number; lon: number } | null> {
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lon: pos.coords.longitude }),
      () => resolve(null),
      { enableHighAccuracy: false, timeout: 6000, maximumAge: 60000 }
    );
  });
}

const THEME_LABELS: Record<ThemeMode, string> = {
  jarvis: 'Thème Jarvis (noir, bleu et violet)',
  light: 'Thème Clair (blanc et bleu)',
  dark: 'Thème Sombre simple (noir et gris)',
};

export default function App() {
  const [settings, setSettings] = useState<OrbisSettings>(() => loadSettings());
  const [trial, setTrial] = useState(() => getTrialStatus());

  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<AppTab>('home');
  const [hubFilter, setHubFilter] = useState<DayFilter>('all');

  const [events, setEvents] = useState<CalendarEventItem[]>([]);
  const [contacts, setContacts] = useState<ContactItem[]>([]);
  const [driveFiles, setDriveFiles] = useState<DriveFileItem[]>([]);
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [nearbyPlaces, setNearbyPlaces] = useState<NearbyPlace[]>([]);
  const [mapsSearchUrl, setMapsSearchUrl] = useState<string | null>(null);

  const [reminders, setReminders] = useState<ReminderItem[]>(() => loadReminders());
  const [notes, setNotes] = useState<NoteItem[]>(() => loadNotes());
  const [entries, setEntries] = useState<ConversationEntry[]>(() => loadHistory());
  const [activeAlert, setActiveAlert] = useState<ReminderItem | null>(null);

  const [workspaceLoading, setWorkspaceLoading] = useState(false);
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null);
  const [isSubmittingAction, setIsSubmittingAction] = useState(false);
  const [isSubmittingText, setIsSubmittingText] = useState(false);

  const isSignedIn = Boolean(user && token);
  const trialExpired = trial.expired && !isSignedIn;

  // Apply theme to <html> immediately
  useEffect(() => {
    const html = document.documentElement;
    html.dataset.theme = settings.theme;
    if (settings.theme === 'light') {
      html.classList.remove('dark');
    } else {
      html.classList.add('dark');
    }
    saveSettings(settings);
  }, [settings]);

  useEffect(() => {
    saveHistory(entries);
  }, [entries]);

  useEffect(() => {
    saveReminders(reminders);
  }, [reminders]);

  useEffect(() => {
    saveNotes(notes);
  }, [notes]);

  // Periodically refresh trial status
  useEffect(() => {
    const timer = window.setInterval(() => setTrial(getTrialStatus()), 60000);
    return () => window.clearInterval(timer);
  }, []);

  const updateSettings = useCallback((patch: Partial<OrbisSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const pushEntry = useCallback(
    (entry: Omit<ConversationEntry, 'id' | 'timestamp' | 'createdAtIso'>) => {
      const full: ConversationEntry = {
        ...entry,
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        timestamp: formatClockFr(),
        createdAtIso: new Date().toISOString(),
      };
      setEntries((prev) => [...prev.slice(-149), full]);
      return full;
    },
    []
  );

  const handleClearHistory = useCallback(() => {
    clearHistoryStorage();
    setEntries([]);
  }, []);

  const handleAddReminder = useCallback(
    (kind: 'reminder' | 'alarm', text: string, time: string, date: string): ReminderItem => {
      const item: ReminderItem = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        kind,
        text: text.trim() || (kind === 'alarm' ? 'Alarme' : 'Rappel'),
        time: time.slice(0, 5),
        date,
        enabled: true,
        triggered: false,
        createdAt: new Date().toISOString(),
      };
      setReminders((prev) => [item, ...prev]);
      return item;
    },
    []
  );

  const handleToggleReminder = useCallback((id: string) => {
    setReminders((prev) =>
      prev.map((r) => (r.id === id ? { ...r, enabled: !r.enabled, triggered: false } : r))
    );
  }, []);

  const handleDeleteReminder = useCallback((id: string) => {
    setReminders((prev) => prev.filter((r) => r.id !== id));
  }, []);

  const handleAddNote = useCallback((text: string): NoteItem => {
    const item: NoteItem = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      text: text.trim(),
      createdAt: new Date().toISOString(),
    };
    setNotes((prev) => [item, ...prev]);
    return item;
  }, []);

  const handleDeleteNote = useCallback((id: string) => {
    setNotes((prev) => prev.filter((n) => n.id !== id));
  }, []);

  const handleAuthExpired = useCallback(() => {
    clearCachedToken();
    setToken(null);
    setAuthNotice('Votre session Google a expiré. Reconnectez-vous pour synchroniser Google.');
  }, []);

  const loadWorkspaceData = useCallback(
    async (accessToken: string) => {
      setWorkspaceLoading(true);
      setWorkspaceError(null);
      try {
        const todayBounds = getDayBoundsIso('today');
        const tomorrowBounds = getDayBoundsIso('tomorrow');
        const [evRes, ctRes, drRes, msgRes] = await Promise.all([
          fetchCalendarEvents(accessToken, todayBounds.timeMin, tomorrowBounds.timeMax),
          fetchContacts(accessToken, 40),
          searchDriveFiles(accessToken, ''),
          fetchRecentMessages(accessToken, 6),
        ]);
        setEvents(evRes);
        setContacts(ctRes);
        setDriveFiles(drRes);
        setMessages(msgRes);
      } catch (err) {
        if (err instanceof WorkspaceAuthError) {
          handleAuthExpired();
          return;
        }
        setWorkspaceError(
          err instanceof Error
            ? err.message
            : 'Impossible de charger vos données Google Workspace.'
        );
      } finally {
        setWorkspaceLoading(false);
      }
    },
    [handleAuthExpired]
  );

  useEffect(() => {
    const unsubscribe = initAuth(
      (signedInUser, accessToken) => {
        setUser(signedInUser);
        setToken(accessToken);
        setIsCheckingAuth(false);
      },
      () => {
        setUser(null);
        setToken(null);
        setIsCheckingAuth(false);
      }
    );
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (token) {
      void loadWorkspaceData(token);
    }
  }, [token, loadWorkspaceData]);

  const handleSignIn = async () => {
    setIsLoggingIn(true);
    setAuthNotice(null);
    try {
      const result = await googleSignIn();
      setUser(result.user);
      setToken(result.accessToken);
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      const msg = err instanceof Error ? err.message : '';
      if (code === 'auth/popup-blocked') {
        setAuthNotice('La fenêtre pop-up a été bloquée. Autorisez les pop-ups puis réessayez.');
      } else if (code === 'auth/unauthorized-domain') {
        setAuthNotice("Ce domaine n'est pas encore autorisé dans Google / Firebase.");
      } else if (msg.includes('access_denied') || code === 'auth/access-denied') {
        setAuthNotice(
          "Accès refusé (403) : ajoutez ce compte Google dans les « Utilisateurs tests » sur Google Cloud Console."
        );
      } else {
        setAuthNotice(
          "Connexion annulée ou bloquée. Si Google affiche « Erreur 403 : access_denied », vérifiez que le compte est autorisé comme testeur."
        );
      }
    } finally {
      setIsLoggingIn(false);
    }
  };

  const voiceSpeakRef = useRef<(text: string) => Promise<void>>(async () => {});
  const voiceSetModeRef = useRef<(m: 'standby' | 'listening' | 'thinking' | 'speaking') => void>(() => {});
  const voiceStopMicRef = useRef<() => void>(() => {});
  const voiceStandbyRef = useRef<() => void>(() => {});

  const handleSignOut = async () => {
    voiceStopMicRef.current();
    voiceStandbyRef.current();
    await logout();
    setUser(null);
    setToken(null);
    setEvents([]);
    setContacts([]);
    setDriveFiles([]);
    setMessages([]);
    setTrial(getTrialStatus());
  };

  // Real active reminder & alarm scheduler (checks every 15s)
  useEffect(() => {
    const check = () => {
      const today = getTodayIsoDate();
      const nowTime = formatClockFr();
      setReminders((prev) => {
        let fired: ReminderItem | null = null;
        const next = prev.map((r) => {
          if (r.enabled && !r.triggered && r.date === today && r.time === nowTime) {
            fired = { ...r, triggered: true };
            return fired;
          }
          return r;
        });
        if (fired) {
          const alertItem = fired as ReminderItem;
          setActiveAlert(alertItem);
          playChime();
          void voiceSpeakRef.current(
            alertItem.kind === 'alarm'
              ? `Alarme ${settings.userName} : ${alertItem.text}`
              : `Rappel ${settings.userName} : ${alertItem.text}`
          );
        }
        return fired ? next : prev;
      });
    };
    check();
    const id = window.setInterval(check, 15000);
    return () => window.clearInterval(id);
  }, [settings.userName]);

  const runNearbySearch = useCallback(async (query: string) => {
    const coords = await getBrowserLocation();
    const res = await fetch('/api/places/nearby', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query,
        lat: coords?.lat ?? null,
        lon: coords?.lon ?? null,
      }),
    });
    if (!res.ok) throw new Error('Impossible de trouver les lieux proches.');
    const data = (await res.json()) as {
      places: NearbyPlace[];
      searchUrl: string;
      directionsUrl: string;
    };
    setNearbyPlaces(data.places ?? []);
    setMapsSearchUrl(data.searchUrl || null);
    return data;
  }, []);

  const handleWakeOnly = useCallback(() => {
    const greeting = buildWakeGreeting(settings.userName);
    pushEntry({ role: 'orbis', text: greeting, actionTag: 'Réveil' });
    void voiceSpeakRef.current(greeting);
  }, [pushEntry, settings.userName]);

  const requireGoogleReply = useCallback(
    async (serviceLabel: string) => {
      const text = `Pour utiliser ${serviceLabel}, connecte d'abord ton compte Google ${settings.userName}.`;
      pushEntry({
        role: 'orbis',
        text,
        actionTag: serviceLabel,
        needsGoogleSignIn: true,
      });
      await voiceSpeakRef.current(text);
    },
    [pushEntry, settings.userName]
  );

  const executeCommand = useCallback(
    async (rawCommand: string) => {
      pushEntry({ role: 'user', text: rawCommand });
      voiceSetModeRef.current('thinking');

      try {
        const interpretRes = await fetch('/api/orbis/interpret', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            command: rawCommand,
            userName: settings.userName,
            localDate: getTodayIsoDate(),
            localTime: formatClockFr(),
            timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Paris',
          }),
        });

        if (!interpretRes.ok) {
          const errPayload = (await interpretRes.json().catch(() => ({}))) as { error?: string };
          throw new Error(errPayload.error || "Impossible d'analyser votre demande.");
        }

        const cmd = (await interpretRes.json()) as InterpretedCommand;

        // #8 Voice Theme Switch
        if (cmd.intent === 'theme_change' && cmd.themeTarget) {
          updateSettings({ theme: cmd.themeTarget });
          const spoken = `C'est fait ${settings.userName}, j'ai activé le ${THEME_LABELS[cmd.themeTarget]}.`;
          pushEntry({ role: 'orbis', text: spoken, actionTag: 'Thème' });
          await voiceSpeakRef.current(spoken);
          return;
        }

        // #9 Reminders & Alarms
        if (cmd.intent === 'reminder_create' || cmd.intent === 'alarm_create') {
          const kind = cmd.intent === 'alarm_create' ? 'alarm' : 'reminder';
          const text =
            cmd.reminderText?.trim() || (kind === 'alarm' ? 'Réveil' : 'Rappel');
          const time = cmd.reminderTime?.trim() || (kind === 'alarm' ? '06:00' : '08:00');
          const date = cmd.reminderDate?.trim() || getTodayIsoDate();
          const created = handleAddReminder(kind, text, time, date);
          const spoken =
            kind === 'alarm'
              ? `Alarme enregistrée pour ${time} ${settings.userName}.`
              : `Rappel enregistré pour ${time} : ${text}.`;
          pushEntry({
            role: 'orbis',
            text: spoken,
            actionTag: kind === 'alarm' ? 'Alarme' : 'Rappel',
            reminders: [created],
          });
          await voiceSpeakRef.current(spoken);
          return;
        }

        // #10 Live Weather (Open-Meteo)
        if (cmd.intent === 'weather_query') {
          const city = cmd.weatherCity?.trim() || '';
          const day = cmd.weatherDay === 'tomorrow' ? 'tomorrow' : 'today';
          const coords = city ? null : await getBrowserLocation();
          const wxRes = await fetch('/api/weather', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              city,
              day,
              lat: coords?.lat ?? null,
              lon: coords?.lon ?? null,
            }),
          });
          if (!wxRes.ok) {
            const err = (await wxRes.json().catch(() => ({}))) as { error?: string };
            throw new Error(err.error || 'Météo indisponible.');
          }
          const weather = (await wxRes.json()) as WeatherInfo;
          const spoken = `${weather.dayLabel} à ${weather.city} : ${weather.description.toLowerCase()}, autour de ${weather.temperature} degrés${
            weather.tempMin !== undefined && weather.tempMax !== undefined
              ? ` (min ${weather.tempMin}, max ${weather.tempMax})`
              : ''
          }.`;
          pushEntry({
            role: 'orbis',
            text: spoken,
            actionTag: 'Météo',
            weather,
          });
          await voiceSpeakRef.current(spoken);
          return;
        }

        // #11 Notes
        if (cmd.intent === 'note_create') {
          const text = cmd.noteText?.trim();
          if (!text) {
            const spoken = `Que veux-tu noter ${settings.userName} ?`;
            pushEntry({ role: 'orbis', text: spoken, actionTag: 'Notes' });
            await voiceSpeakRef.current(spoken);
            return;
          }
          const created = handleAddNote(text);
          const spoken = `C'est noté ${settings.userName} : ${text}.`;
          pushEntry({ role: 'orbis', text: spoken, actionTag: 'Notes', notes: [created] });
          await voiceSpeakRef.current(spoken);
          return;
        }

        if (cmd.intent === 'note_list') {
          const spoken =
            notes.length === 0
              ? `Tu n'as aucune note enregistrée ${settings.userName}.`
              : `Voici tes dernières notes : ${notes
                  .slice(0, 4)
                  .map((n) => n.text)
                  .join('. ')}.`;
          pushEntry({
            role: 'orbis',
            text: spoken,
            actionTag: 'Notes',
            notes: notes.slice(0, 6),
          });
          await voiceSpeakRef.current(spoken);
          return;
        }

        // #12 Web Search (Gemini Google Search Grounding)
        if (cmd.intent === 'web_search') {
          const q = cmd.searchQuery?.trim() || rawCommand;
          const sRes = await fetch('/api/orbis/search', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ query: q, userName: settings.userName }),
          });
          if (!sRes.ok) {
            const err = (await sRes.json().catch(() => ({}))) as { error?: string };
            throw new Error(err.error || 'Recherche web indisponible.');
          }
          const data = (await sRes.json()) as { answer: string; sources: SearchSource[] };
          pushEntry({
            role: 'orbis',
            text: data.answer,
            actionTag: 'Recherche web',
            sources: data.sources,
          });
          await voiceSpeakRef.current(data.answer);
          return;
        }

        // #5 Maps Nearby & Turn-by-Turn Navigation
        if (cmd.intent === 'maps_search' || cmd.intent === 'maps_directions') {
          const query =
            cmd.intent === 'maps_directions'
              ? cmd.destinationQuery?.trim() || cmd.mapsQuery?.trim() || 'aéroport'
              : cmd.mapsQuery?.trim() || 'pharmacie';
          const result = await runNearbySearch(query);
          const first = result.places[0];

          const spoken =
            cmd.intent === 'maps_directions'
              ? `Itinéraire prêt vers « ${first?.name || query} ». Appuie sur Lancer la navigation pour démarrer le trajet.`
              : first
                ? `Voici « ${first.name} »${first.distanceMeters ? ` à environ ${Math.round(first.distanceMeters)} mètres` : ''}. Appuie sur Trajet pour ouvrir l'itinéraire.`
                : `Ouvre le lien Google Maps ci-dessous pour voir « ${query} ».`;

          pushEntry({
            role: 'orbis',
            text: spoken,
            actionTag: 'Maps',
            places: result.places.slice(0, 4),
            mapsSearchUrl: result.searchUrl,
            mapsDirectionsUrl: cmd.intent === 'maps_directions' ? result.directionsUrl : undefined,
            mapsQuery: query,
          });
          await voiceSpeakRef.current(spoken);
          return;
        }

        // Google Workspace commands require Google Sign-In
        if (!token) {
          const label =
            cmd.intent === 'calendar_list' || cmd.intent === 'calendar_create'
              ? 'Google Calendar'
              : cmd.intent === 'contact_call' || cmd.intent === 'contact_phone'
                ? 'Google Contacts'
                : cmd.intent === 'drive_search' || cmd.intent === 'drive_recent'
                  ? 'Google Drive'
                  : cmd.intent === 'messages_list' || cmd.intent === 'message_send'
                    ? 'Gmail'
                    : null;
          if (label) {
            await requireGoogleReply(label);
            return;
          }
        }

        // #2 Google Calendar
        if (token && cmd.intent === 'calendar_list') {
          const scope = cmd.calendarScope || 'today';
          const bounds = getDayBoundsIso(scope);
          const list = await fetchCalendarEvents(token, bounds.timeMin, bounds.timeMax);

          let spoken: string;
          if (list.length === 0) {
            spoken =
              scope === 'today'
                ? `Tu es libre aujourd'hui ${settings.userName}`
                : scope === 'tomorrow'
                  ? `Tu n'as aucun rendez-vous demain ${settings.userName}.`
                  : `Tu n'as aucun rendez-vous prévu cette semaine ${settings.userName}.`;
          } else {
            const summaryList = list
              .slice(0, 3)
              .map((ev) => {
                if (ev.isAllDay) return ev.summary;
                const t = new Date(ev.start);
                const h = Number.isNaN(t.getTime())
                  ? ''
                  : new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' }).format(t);
                return `${ev.summary}${h ? ` à ${h}` : ''}`;
              })
              .join(', ');
            spoken = `Pour ${bounds.label}, tu as ${list.length} rendez-vous : ${summaryList}.`;
          }

          pushEntry({ role: 'orbis', text: spoken, actionTag: 'Agenda', events: list });
          await voiceSpeakRef.current(spoken);
          return;
        }

        if (token && cmd.intent === 'calendar_create') {
          const title = cmd.eventTitle?.trim() || 'Rendez-vous';
          const date = cmd.eventDate?.trim() || getTodayIsoDate();
          const startTime = cmd.eventStartTime?.trim() || '15:00';
          const durationMinutes = cmd.eventDurationMinutes || 60;
          setPendingAction({ type: 'create_event', title, date, startTime, durationMinutes });
          const spoken = `Confirme-tu l'ajout de « ${title} » le ${date} à ${startTime} ?`;
          pushEntry({ role: 'orbis', text: spoken, actionTag: 'Confirmation requise' });
          await voiceSpeakRef.current(spoken);
          return;
        }

        // #3 Google Contacts
        if (token && (cmd.intent === 'contact_call' || cmd.intent === 'contact_phone')) {
          const query = cmd.contactQuery?.trim() || '';
          const found = await searchContacts(token, query);
          if (found.length === 0) {
            const spoken = `Je n'ai trouvé aucun contact nommé « ${query} ».`;
            pushEntry({ role: 'orbis', text: spoken, actionTag: 'Contacts' });
            await voiceSpeakRef.current(spoken);
            return;
          }
          const first = found[0];
          const phone = first.phoneNumbers[0];
          if (cmd.intent === 'contact_phone') {
            const spoken = phone
              ? `Le numéro de ${first.displayName} est le ${phone}.`
              : `Je n'ai pas de numéro enregistré pour ${first.displayName}.`;
            pushEntry({ role: 'orbis', text: spoken, actionTag: 'Contacts', contacts: found.slice(0, 3) });
            await voiceSpeakRef.current(spoken);
            return;
          }
          if (!phone) {
            const spoken = `${first.displayName} n'a pas de numéro de téléphone enregistré.`;
            pushEntry({ role: 'orbis', text: spoken, actionTag: 'Contacts', contacts: found.slice(0, 3) });
            await voiceSpeakRef.current(spoken);
            return;
          }
          setPendingAction({ type: 'call_contact', contactName: first.displayName, phoneNumber: phone });
          const spoken = `J'ai trouvé ${first.displayName}. Veux-tu lancer l'appel au ${phone} ?`;
          pushEntry({ role: 'orbis', text: spoken, actionTag: 'Appel', contacts: [first] });
          await voiceSpeakRef.current(spoken);
          return;
        }

        // #4 Google Drive
        if (token && (cmd.intent === 'drive_search' || cmd.intent === 'drive_recent')) {
          const query = cmd.intent === 'drive_recent' ? '' : cmd.driveQuery?.trim() || '';
          const files = await searchDriveFiles(token, query);
          setDriveFiles(files);
          const spoken =
            files.length === 0
              ? query
                ? `Je n'ai trouvé aucun fichier correspondant à « ${query} » dans Google Drive.`
                : 'Votre Google Drive est vide.'
              : cmd.intent === 'drive_recent'
                ? `Voici tes ${Math.min(5, files.length)} derniers fichiers Drive, dont « ${files[0].name} ».`
                : files.length === 1
                  ? `J'ai trouvé ton fichier « ${files[0].name} ». Clique dessus pour l'ouvrir.`
                  : `J'ai trouvé ${files.length} fichiers dans Google Drive, dont « ${files[0].name} ».`;

          pushEntry({ role: 'orbis', text: spoken, actionTag: 'Google Drive', driveFiles: files.slice(0, 5) });
          await voiceSpeakRef.current(spoken);
          return;
        }

        // #6 Google Messages (Gmail)
        if (token && cmd.intent === 'messages_list') {
          const list = await fetchRecentMessages(token, 5, cmd.messageQuery || '');
          setMessages(list);
          const spoken =
            list.length === 0
              ? `Tu n'as aucun message récent ${settings.userName}.`
              : `Tu as ${list.length} messages récents. Le dernier vient de ${list[0].from}, objet : ${list[0].subject}.`;
          pushEntry({ role: 'orbis', text: spoken, actionTag: 'Messages', messages: list });
          await voiceSpeakRef.current(spoken);
          return;
        }

        if (token && cmd.intent === 'message_send') {
          const recQuery = cmd.recipientQuery?.trim() || '';
          const isEmail = recQuery.includes('@');
          let recipientName = recQuery;
          let recipientEmail = isEmail ? recQuery : '';
          if (!isEmail && recQuery) {
            const matched = await searchContacts(token, recQuery);
            const withEmail = matched.find((c) => c.emails.length > 0);
            if (withEmail) {
              recipientName = withEmail.displayName;
              recipientEmail = withEmail.emails[0];
            }
          }
          if (!recipientEmail) {
            const spoken = `Je n'ai pas trouvé d'adresse e-mail pour « ${recQuery} ».`;
            pushEntry({ role: 'orbis', text: spoken, actionTag: 'Messages' });
            await voiceSpeakRef.current(spoken);
            return;
          }
          setPendingAction({
            type: 'send_message',
            recipientName,
            recipientEmail,
            subject: cmd.messageSubject?.trim() || 'Message envoyé via ORBIS',
            body: cmd.messageBody?.trim() || 'Bonjour,',
          });
          const spoken = `Es-tu sûr de vouloir envoyer ce message à ${recipientName} ?`;
          pushEntry({ role: 'orbis', text: spoken, actionTag: 'Confirmation requise' });
          await voiceSpeakRef.current(spoken);
          return;
        }

        const general = cmd.reply || buildWakeGreeting(settings.userName);
        pushEntry({ role: 'orbis', text: general });
        await voiceSpeakRef.current(general);
      } catch (err) {
        if (err instanceof WorkspaceAuthError) {
          handleAuthExpired();
          return;
        }
        const msg = err instanceof Error ? err.message : 'Une erreur est survenue.';
        pushEntry({ role: 'orbis', text: msg, isError: true, actionTag: 'Erreur' });
        await voiceSpeakRef.current(msg);
      }
    },
    [
      token,
      settings.userName,
      notes,
      pushEntry,
      updateSettings,
      handleAddReminder,
      handleAddNote,
      runNearbySearch,
      requireGoogleReply,
      handleAuthExpired,
    ]
  );

  const voice = useVoiceEngine({
    onWakeOnly: handleWakeOnly,
    onCommand: executeCommand,
    voiceOutputEnabled: settings.voiceOutputEnabled,
    voiceGender: settings.voiceGender,
    wakeWordEnabled: settings.wakeWordEnabled,
  });

  useEffect(() => {
    voiceSpeakRef.current = voice.speak;
    voiceSetModeRef.current = voice.setMode;
    voiceStopMicRef.current = voice.stopMic;
    voiceStandbyRef.current = voice.triggerStandby;
  }, [voice.speak, voice.setMode, voice.stopMic, voice.triggerStandby]);

  const handleTextOrSuggestion = useCallback(
    async (text: string) => {
      const cleaned = text.trim();
      if (!cleaned) return;
      setActiveTab('voice');
      setIsSubmittingText(true);
      try {
        const { hasWakeWord, remainder } = normalizeWakeTranscript(cleaned);
        if (settings.wakeWordEnabled && hasWakeWord && !remainder) {
          voice.wakeUp();
          handleWakeOnly();
          return;
        }
        voice.wakeUp();
        await executeCommand(hasWakeWord ? remainder || cleaned : cleaned);
      } finally {
        setIsSubmittingText(false);
      }
    },
    [executeCommand, handleWakeOnly, settings.wakeWordEnabled, voice]
  );

  const handleConfirmPendingAction = async () => {
    if (!pendingAction) return;
    if (pendingAction.type === 'call_contact') {
      setPendingAction(null);
      return;
    }
    if (!token) {
      setPendingAction(null);
      handleAuthExpired();
      return;
    }
    setIsSubmittingAction(true);
    try {
      if (pendingAction.type === 'create_event') {
        const created = await createCalendarEvent(token, {
          summary: pendingAction.title,
          date: pendingAction.date,
          startTime: pendingAction.startTime,
          durationMinutes: pendingAction.durationMinutes,
        });
        setEvents((prev) => [created, ...prev]);
        const spoken = `C'est ajouté ${settings.userName} : « ${created.summary} » le ${pendingAction.date} à ${pendingAction.startTime}.`;
        pushEntry({ role: 'orbis', text: spoken, actionTag: 'Agenda', events: [created] });
        setPendingAction(null);
        await voice.speak(spoken);
      } else if (pendingAction.type === 'send_message') {
        await sendGmailMessage(token, {
          to: pendingAction.recipientEmail,
          subject: pendingAction.subject,
          body: pendingAction.body,
        });
        const spoken = `Ton message pour ${pendingAction.recipientName} a bien été envoyé.`;
        pushEntry({ role: 'orbis', text: spoken, actionTag: 'Messages' });
        setPendingAction(null);
        await voice.speak(spoken);
        void loadWorkspaceData(token);
      }
    } catch (err) {
      if (err instanceof WorkspaceAuthError) {
        setPendingAction(null);
        handleAuthExpired();
        return;
      }
      const msg = err instanceof Error ? err.message : 'Action impossible pour le moment.';
      pushEntry({ role: 'orbis', text: msg, isError: true, actionTag: 'Erreur' });
      setPendingAction(null);
      await voice.speak(msg);
    } finally {
      setIsSubmittingAction(false);
    }
  };

  const handleToggleMic = () => {
    if (voice.isMicActive) voice.stopMic();
    else void voice.startMic();
  };

  const handleSearchDriveFromHub = async (query: string) => {
    if (!token) return;
    try {
      const files = await searchDriveFiles(token, query);
      setDriveFiles(files);
    } catch (err) {
      if (err instanceof WorkspaceAuthError) handleAuthExpired();
    }
  };

  const handleOpenHubFilter = (filter: DayFilter) => {
    setHubFilter(filter);
    setActiveTab('day');
  };

  if (isCheckingAuth) {
    return (
      <div
        className="min-h-[100dvh] flex flex-col items-center justify-center gap-5"
        style={{ backgroundColor: 'var(--bg-canvas)' }}
      >
        <OrbisLogo size="lg" />
        <p className="text-xs tracking-wider" style={{ color: 'var(--text-muted)' }}>
          Chargement...
        </p>
      </div>
    );
  }

  // After 3 days without account, Google Sign-In becomes mandatory!
  if (trialExpired) {
    return (
      <SignedOutScreen
        onSignIn={handleSignIn}
        isSigningIn={isLoggingIn}
        notice={authNotice}
        trialExpired
      />
    );
  }

  const standbyLabel = !voice.isMicActive
    ? settings.wakeWordEnabled
      ? 'Touchez le micro puis dites « ORBIS »'
      : 'Touchez le micro pour parler'
    : settings.wakeWordEnabled && !voice.isAwake
      ? 'ORBIS attend en silence · Dites « ORBIS »'
      : voice.mode === 'speaking'
        ? 'ORBIS parle...'
        : voice.mode === 'thinking'
          ? 'Traitement...'
          : `Je vous écoute, ${settings.userName}`;

  const quickShortcuts = [
    { label: 'Agenda', icon: Calendar, onClick: () => handleOpenHubFilter('calendar') },
    { label: 'Rappels', icon: Bell, onClick: () => handleOpenHubFilter('reminders') },
    { label: 'Notes', icon: StickyNote, onClick: () => handleOpenHubFilter('notes') },
    { label: 'Météo', icon: CloudSun, onClick: () => void handleTextOrSuggestion('Météo à Bangui demain') },
    { label: 'Historique', icon: History, onClick: () => setActiveTab('history') },
  ];

  const homeStage = (
    <div className="flex flex-col items-center justify-between min-h-[calc(100dvh-160px)] lg:min-h-[680px] py-2">
      <div className="w-full flex items-center justify-between gap-3">
        <div>
          <p className="text-base sm:text-lg font-bold" style={{ color: 'var(--text-primary)' }}>
            Bonjour, {settings.userName}
          </p>
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            {standbyLabel}
            {!isSignedIn ? ` · Essai : ${trial.daysRemaining} j` : ''}
          </p>
        </div>
        <button
          type="button"
          onClick={() => updateSettings({ voiceOutputEnabled: !settings.voiceOutputEnabled })}
          aria-label={settings.voiceOutputEnabled ? 'Couper la voix' : 'Activer la voix'}
          className="orbis-surface min-h-[44px] min-w-[44px] rounded-2xl flex items-center justify-center cursor-pointer"
          style={{ color: 'var(--text-secondary)' }}
        >
          {settings.voiceOutputEnabled ? (
            <Volume2 className="h-4.5 w-4.5" />
          ) : (
            <VolumeX className="h-4.5 w-4.5" />
          )}
        </button>
      </div>

      <div className="my-6 flex flex-col items-center text-center w-full">
        <OrbisOrb
          mode={voice.mode}
          audioLevel={voice.audioLevel}
          size="lg"
          onClick={handleToggleMic}
          ariaLabel={voice.isMicActive ? 'Arrêter le micro' : 'Activer le micro ORBIS'}
        />

        <WaveformBars mode={voice.mode} audioLevel={voice.audioLevel} className="w-full max-w-xs mt-6" />

        {voice.liveTranscript && (
          <p className="mt-3 text-sm max-w-sm leading-relaxed" style={{ color: 'var(--accent-text)' }}>
            « {voice.liveTranscript} »
          </p>
        )}

        {voice.micError && (
          <p className="mt-3 text-xs text-rose-400 bg-rose-500/10 border border-rose-400/20 rounded-xl px-3.5 py-2 max-w-sm">
            {voice.micError}
          </p>
        )}

        {entries.length > 0 && !voice.liveTranscript && (
          <div
            className="orbis-surface mt-4 w-full max-w-sm rounded-2xl px-4 py-3 text-sm"
            style={{ color: 'var(--text-primary)' }}
          >
            {entries[entries.length - 1].text}
          </div>
        )}
      </div>

      <div className="w-full flex flex-col items-center gap-5">
        <button
          type="button"
          onClick={handleToggleMic}
          aria-label={voice.isMicActive ? 'Arrêter le microphone' : 'Activer le microphone'}
          className="orbis-cta relative h-20 w-20 rounded-full flex items-center justify-center cursor-pointer transition-transform active:scale-95"
        >
          <span
            aria-hidden="true"
            className="absolute inset-[-7px] rounded-full border"
            style={{ borderColor: 'var(--border-strong)' }}
          />
          <Mic className="h-8 w-8 text-white" />
        </button>

        <p className="text-xs font-semibold tracking-wide" style={{ color: 'var(--text-secondary)' }}>
          {voice.isMicActive
            ? settings.wakeWordEnabled
              ? 'Micro actif · Dites « ORBIS »'
              : 'Micro actif · Parlez librement'
            : 'Appuyez pour activer la voix'}
        </p>

        <div className="w-full max-w-sm grid grid-cols-5 gap-2">
          {quickShortcuts.map(({ label, icon: Icon, onClick }) => (
            <button
              key={label}
              type="button"
              onClick={onClick}
              className="flex flex-col items-center gap-1.5 cursor-pointer transition-opacity hover:opacity-85"
              style={{ color: 'var(--text-muted)' }}
            >
              <span
                className="orbis-surface h-11 w-11 rounded-full flex items-center justify-center"
                style={{ color: 'var(--accent-text)' }}
              >
                <Icon className="h-4.5 w-4.5" />
              </span>
              <span className="text-[11px] font-medium truncate">{label}</span>
            </button>
          ))}
        </div>

        {events.length > 0 && (
          <div className="w-full lg:hidden space-y-2 pt-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                À venir
              </p>
              <button
                type="button"
                onClick={() => handleOpenHubFilter('calendar')}
                className="text-xs cursor-pointer"
                style={{ color: 'var(--accent-text)' }}
              >
                Tout voir
              </button>
            </div>
            {events.slice(0, 2).map((ev) => (
              <EventRow key={ev.id} event={ev} />
            ))}
          </div>
        )}
      </div>
    </div>
  );

  const hubElement = (
    <WorkspaceHub
      isSignedIn={isSignedIn}
      userName={settings.userName}
      events={events}
      contacts={contacts}
      driveFiles={driveFiles}
      messages={messages}
      nearbyPlaces={nearbyPlaces}
      mapsSearchUrl={mapsSearchUrl}
      reminders={reminders}
      notes={notes}
      loading={workspaceLoading}
      error={workspaceError}
      onRefresh={() => token && void loadWorkspaceData(token)}
      onSignIn={handleSignIn}
      onCallContact={(name, phone) =>
        setPendingAction({ type: 'call_contact', contactName: name, phoneNumber: phone })
      }
      onMessageContact={(name, email) =>
        setPendingAction({
          type: 'send_message',
          recipientName: name,
          recipientEmail: email,
          subject: 'Message via ORBIS',
          body: 'Bonjour,',
        })
      }
      onSearchMaps={async (q) => {
        await runNearbySearch(q);
      }}
      onSearchDrive={handleSearchDriveFromHub}
      onAddReminder={handleAddReminder}
      onToggleReminder={handleToggleReminder}
      onDeleteReminder={handleDeleteReminder}
      onAddNote={handleAddNote}
      onDeleteNote={handleDeleteNote}
      onOpenVoice={() => setActiveTab('voice')}
      initialFilter={hubFilter}
    />
  );

  const conversationElement = (
    <ConversationView
      mode={voice.mode}
      isAwake={voice.isAwake}
      isMicActive={voice.isMicActive}
      wakeWordEnabled={settings.wakeWordEnabled}
      audioLevel={voice.audioLevel}
      liveTranscript={voice.liveTranscript}
      entries={entries}
      voiceOutputEnabled={settings.voiceOutputEnabled}
      isSubmittingText={isSubmittingText}
      onBack={() => setActiveTab('home')}
      onToggleMic={handleToggleMic}
      onToggleVoiceOutput={() =>
        updateSettings({ voiceOutputEnabled: !settings.voiceOutputEnabled })
      }
      onSendTextCommand={handleTextOrSuggestion}
      onCallContact={(name, phone) =>
        setPendingAction({ type: 'call_contact', contactName: name, phoneNumber: phone })
      }
      onMessageContact={(name, email) =>
        setPendingAction({
          type: 'send_message',
          recipientName: name,
          recipientEmail: email,
          subject: 'Message via ORBIS',
          body: 'Bonjour,',
        })
      }
      onSignIn={handleSignIn}
      onDeleteNote={handleDeleteNote}
      onToggleReminder={handleToggleReminder}
      onDeleteReminder={handleDeleteReminder}
    />
  );

  const settingsElement = (
    <SettingsView
      settings={settings}
      user={user}
      daysRemaining={trial.daysRemaining}
      trialExpired={trialExpired}
      isSigningIn={isLoggingIn}
      authNotice={authNotice}
      onUpdateSettings={updateSettings}
      onTestVoice={() => void voice.speak(buildWakeGreeting(settings.userName))}
      onClearHistory={handleClearHistory}
      onSignIn={handleSignIn}
      onSignOut={handleSignOut}
    />
  );

  const historyElement = (
    <HistoryView
      entries={entries}
      onClearHistory={handleClearHistory}
      onReusePrompt={(txt) => void handleTextOrSuggestion(txt)}
    />
  );

  return (
    <div
      className="relative min-h-[100dvh] w-full overflow-x-hidden"
      style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--text-primary)' }}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none fixed top-[-14%] left-1/2 -translate-x-1/2 h-[460px] w-[620px] rounded-full blur-[130px]"
        style={{ background: 'var(--ambient-grad)', opacity: 'var(--ambient-opacity)' }}
      />

      {/* Active Reminder/Alarm Alert Banner */}
      {activeAlert && (
        <div
          className="fixed top-18 left-4 right-4 z-50 max-w-md mx-auto orbis-surface rounded-2xl p-4 shadow-2xl flex items-center justify-between gap-3"
          style={{ borderColor: 'var(--accent-primary)' }}
        >
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--accent-text)' }}>
              {activeAlert.kind === 'alarm' ? 'Alarme' : 'Rappel'} · {activeAlert.time}
            </p>
            <p className="text-sm font-bold truncate" style={{ color: 'var(--text-primary)' }}>
              {activeAlert.text}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setActiveAlert(null)}
            aria-label="Fermer l'alerte"
            className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center cursor-pointer"
            style={{ background: 'var(--accent-soft)', color: 'var(--accent-text)' }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Header */}
      <header
        className="sticky top-0 z-30 h-16 px-5 lg:px-8 flex items-center justify-between gap-4 backdrop-blur-md border-b"
        style={{ backgroundColor: 'var(--bg-header)', borderColor: 'var(--border-subtle)' }}
      >
        <div className="w-11 lg:w-auto flex items-center">
          <button
            type="button"
            onClick={() => setActiveTab('home')}
            className="hidden lg:inline-flex items-center cursor-pointer"
          >
            <OrbisLogo size="sm" />
          </button>
        </div>

        <button type="button" onClick={() => setActiveTab('home')} className="lg:hidden cursor-pointer">
          <OrbisLogo size="sm" />
        </button>

        <nav className="hidden lg:flex items-center gap-6 text-sm font-medium">
          {(
            [
              { id: 'home', label: 'Accueil' },
              { id: 'voice', label: 'Conversation' },
              { id: 'day', label: 'Journée' },
              { id: 'history', label: 'Historique' },
              { id: 'settings', label: 'Paramètres' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className="whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              style={{
                color: activeTab === item.id ? 'var(--text-primary)' : 'var(--text-muted)',
              }}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <button
          type="button"
          onClick={() => setActiveTab('settings')}
          aria-label="Paramètres"
          className="orbis-surface min-h-[40px] min-w-[40px] rounded-full overflow-hidden flex items-center justify-center cursor-pointer shrink-0"
        >
          {user?.photoURL ? (
            <img
              src={user.photoURL}
              alt={user.displayName || 'Profil'}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          ) : (
            <SettingsIcon className="h-4.5 w-4.5" style={{ color: 'var(--text-secondary)' }} />
          )}
        </button>
      </header>

      {/* Main Content */}
      <main className="relative z-10 max-w-6xl mx-auto px-5 lg:px-8 pt-4 pb-24 lg:pb-12">
        <div className="lg:hidden">
          {activeTab === 'home' && homeStage}
          {activeTab === 'voice' && conversationElement}
          {activeTab === 'day' && hubElement}
          {activeTab === 'history' && historyElement}
          {activeTab === 'settings' && settingsElement}
        </div>

        <div className="hidden lg:grid lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5 sticky top-24">
            <div className="orbis-surface rounded-3xl p-6">
              {activeTab === 'voice' ? conversationElement : homeStage}
            </div>
          </div>

          <div className="lg:col-span-7 space-y-6">
            {activeTab === 'settings' && settingsElement}
            {activeTab === 'history' && historyElement}
            {activeTab === 'day' && hubElement}
            {(activeTab === 'home' || activeTab === 'voice') && (
              <>
                {conversationElement}
                <div className="pt-4 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                  {hubElement}
                </div>
              </>
            )}
          </div>
        </div>
      </main>

      {/* Fixed Mobile Bottom Nav (5 concise items including Historique & Paramètres) */}
      <nav
        aria-label="Navigation principale"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 backdrop-blur-md border-t pb-safe"
        style={{ backgroundColor: 'var(--bg-nav)', borderColor: 'var(--border-subtle)' }}
      >
        <div className="grid grid-cols-5 h-16 items-center">
          {(
            [
              { id: 'home', label: 'Accueil', icon: Home },
              { id: 'voice', label: 'Voix', icon: MessageSquare },
              { id: 'day', label: 'Journée', icon: Calendar },
              { id: 'history', label: 'Historique', icon: History },
              { id: 'settings', label: 'Réglages', icon: SettingsIcon },
            ] as const
          ).map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className="min-h-[48px] flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors"
                style={{ color: active ? 'var(--accent-text)' : 'var(--text-muted)' }}
              >
                <Icon className="h-5 w-5" />
                <span className="text-[10px] font-medium tracking-tight">{label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {pendingAction && (
        <ConfirmationSheet
          action={pendingAction}
          isSubmitting={isSubmittingAction}
          onConfirm={handleConfirmPendingAction}
          onCancel={() => setPendingAction(null)}
        />
      )}
    </div>
  );
}
