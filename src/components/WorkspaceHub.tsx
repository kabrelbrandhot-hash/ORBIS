import { useEffect, useState } from 'react';
import {
  AlertCircle,
  ExternalLink,
  MapPin,
  Mic,
  Plus,
  RefreshCw,
  Search,
} from 'lucide-react';
import type {
  CalendarEventItem,
  ContactItem,
  DayFilter,
  DriveFileItem,
  MessageItem,
  NearbyPlace,
  NoteItem,
  ReminderItem,
} from '../types/orbis';
import { formatFullDateFr, getSafeExternalUrl, getTodayIsoDate } from '../utils/format';
import {
  ContactRow,
  DriveFileRow,
  EventRow,
  MessageRow,
  NoteRow,
  PlaceRow,
  ReminderRow,
} from './ResultCards';

interface WorkspaceHubProps {
  isSignedIn: boolean;
  userName: string;
  events: CalendarEventItem[];
  contacts: ContactItem[];
  driveFiles: DriveFileItem[];
  messages: MessageItem[];
  nearbyPlaces: NearbyPlace[];
  mapsSearchUrl: string | null;
  reminders: ReminderItem[];
  notes: NoteItem[];
  loading: boolean;
  error: string | null;
  onRefresh: () => void;
  onSignIn: () => void;
  onCallContact: (name: string, phone: string) => void;
  onMessageContact: (name: string, email: string) => void;
  onSearchMaps: (query: string) => Promise<void>;
  onSearchDrive: (query: string) => Promise<void>;
  onAddReminder: (kind: 'reminder' | 'alarm', text: string, time: string, date: string) => void;
  onToggleReminder: (id: string) => void;
  onDeleteReminder: (id: string) => void;
  onAddNote: (text: string) => void;
  onDeleteNote: (id: string) => void;
  onOpenVoice: () => void;
  initialFilter?: DayFilter;
}

const FILTERS: Array<{ id: DayFilter; label: string }> = [
  { id: 'all', label: 'Tout' },
  { id: 'reminders', label: 'Rappels' },
  { id: 'notes', label: 'Notes' },
  { id: 'calendar', label: 'Agenda' },
  { id: 'contacts', label: 'Contacts' },
  { id: 'drive', label: 'Drive' },
  { id: 'messages', label: 'Messages' },
  { id: 'maps', label: 'Carte' },
];

export function WorkspaceHub({
  isSignedIn,
  userName,
  events,
  contacts,
  driveFiles,
  messages,
  nearbyPlaces,
  mapsSearchUrl,
  reminders,
  notes,
  loading,
  error,
  onRefresh,
  onSignIn,
  onCallContact,
  onMessageContact,
  onSearchMaps,
  onSearchDrive,
  onAddReminder,
  onToggleReminder,
  onDeleteReminder,
  onAddNote,
  onDeleteNote,
  onOpenVoice,
  initialFilter = 'all',
}: WorkspaceHubProps) {
  const [filter, setFilter] = useState<DayFilter>(initialFilter);

  useEffect(() => {
    setFilter(initialFilter);
  }, [initialFilter]);

  const [driveInput, setDriveInput] = useState('');
  const [mapsInput, setMapsInput] = useState('pharmacie');
  const [searchingMaps, setSearchingMaps] = useState(false);
  const [searchingDrive, setSearchingDrive] = useState(false);

  const [remText, setRemText] = useState('');
  const [remTime, setRemTime] = useState('08:00');
  const [remKind, setRemKind] = useState<'reminder' | 'alarm'>('reminder');
  const [noteDraft, setNoteDraft] = useState('');

  const safeMapsUrl = getSafeExternalUrl(mapsSearchUrl || undefined);

  const handleMapsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mapsInput.trim()) return;
    setSearchingMaps(true);
    try {
      await onSearchMaps(mapsInput.trim());
    } finally {
      setSearchingMaps(false);
    }
  };

  const handleDriveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSearchingDrive(true);
    try {
      await onSearchDrive(driveInput.trim());
    } finally {
      setSearchingDrive(false);
    }
  };

  const handleReminderSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = remText.trim() || (remKind === 'alarm' ? 'Alarme' : 'Rappel');
    onAddReminder(remKind, cleaned, remTime || '08:00', getTodayIsoDate());
    setRemText('');
  };

  const handleNoteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteDraft.trim()) return;
    onAddNote(noteDraft.trim());
    setNoteDraft('');
  };

  const showGoogleGate = !isSignedIn && (filter === 'calendar' || filter === 'contacts' || filter === 'drive' || filter === 'messages');

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight" style={{ color: 'var(--text-primary)' }}>
            Votre journée
          </h2>
          <p className="text-xs sm:text-sm mt-0.5" style={{ color: 'var(--text-muted)' }}>
            {formatFullDateFr()}
          </p>
        </div>
        {isSignedIn && (
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            aria-label="Actualiser Google Suite"
            className="orbis-surface min-h-[44px] min-w-[44px] rounded-2xl flex items-center justify-center cursor-pointer shrink-0"
            style={{ color: 'var(--text-secondary)' }}
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        )}
      </div>

      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 -mx-1 px-1">
        {FILTERS.map((item) => {
          const active = filter === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setFilter(item.id)}
              className={`min-h-[40px] px-4 rounded-full text-xs font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                active ? 'orbis-cta text-white' : 'orbis-surface'
              }`}
              style={active ? undefined : { color: 'var(--text-secondary)' }}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {showGoogleGate && (
        <div className="orbis-surface rounded-3xl p-5 space-y-3 text-center">
          <p className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
            Connectez Google pour synchroniser ce service
          </p>
          <p className="text-xs max-w-sm mx-auto leading-relaxed" style={{ color: 'var(--text-muted)' }}>
            Les rappels, alarmes, notes, météo, recherche internet et liens Maps fonctionnent sans compte. Pour Google Calendar, Contacts, Drive et Gmail, connectez votre compte Google.
          </p>
          <button type="button" onClick={onSignIn} className="gsi-material-button mx-auto">
            <div className="gsi-material-button-content-wrapper">
              <div className="gsi-material-button-icon">
                <svg version="1.1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" style={{ display: 'block' }}>
                  <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                  <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                  <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                  <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                  <path fill="none" d="M0 0h48v48H0z" />
                </svg>
              </div>
              <span className="whitespace-nowrap">Se connecter avec Google</span>
            </div>
          </button>
        </div>
      )}

      {error && isSignedIn && (
        <div className="rounded-2xl bg-rose-500/10 border border-rose-400/20 p-4 flex items-start gap-3">
          <AlertCircle className="h-4.5 w-4.5 text-rose-400 shrink-0 mt-0.5" />
          <div className="min-w-0 flex-1">
            <p className="text-xs sm:text-sm text-rose-300 leading-relaxed">{error}</p>
            <button
              type="button"
              onClick={onRefresh}
              className="mt-2 text-xs font-semibold underline underline-offset-4 cursor-pointer"
              style={{ color: 'var(--text-primary)' }}
            >
              Réessayer
            </button>
          </div>
        </div>
      )}

      {/* Rappels & Alarmes (#9) */}
      {(filter === 'all' || filter === 'reminders') && (
        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
              Rappels & Alarmes
            </h3>
            <span className="text-xs tabular-nums" style={{ color: 'var(--text-muted)' }}>
              {reminders.length} actif{reminders.length > 1 ? 's' : ''}
            </span>
          </div>

          {filter === 'reminders' && (
            <form onSubmit={handleReminderSubmit} className="orbis-surface rounded-2xl p-3 space-y-2.5">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setRemKind('reminder')}
                  className="flex-1 h-9 rounded-xl text-xs font-semibold cursor-pointer"
                  style={{
                    background: remKind === 'reminder' ? 'var(--accent-soft)' : 'var(--bg-surface-2)',
                    color: remKind === 'reminder' ? 'var(--accent-text)' : 'var(--text-muted)',
                  }}
                >
                  Rappel
                </button>
                <button
                  type="button"
                  onClick={() => setRemKind('alarm')}
                  className="flex-1 h-9 rounded-xl text-xs font-semibold cursor-pointer"
                  style={{
                    background: remKind === 'alarm' ? 'var(--accent-soft)' : 'var(--bg-surface-2)',
                    color: remKind === 'alarm' ? 'var(--accent-text)' : 'var(--text-muted)',
                  }}
                >
                  Alarme
                </button>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={remText}
                  onChange={(e) => setRemText(e.target.value)}
                  placeholder={remKind === 'alarm' ? 'Ex : Réveil' : "Ex : Boire de l'eau"}
                  className="orbis-input flex-1 h-10 px-3.5 rounded-xl text-xs"
                />
                <input
                  type="time"
                  value={remTime}
                  onChange={(e) => setRemTime(e.target.value)}
                  className="orbis-input h-10 px-2.5 rounded-xl text-xs font-mono tabular-nums"
                />
                <button
                  type="submit"
                  aria-label="Ajouter"
                  className="orbis-cta h-10 w-10 rounded-xl text-white flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </form>
          )}

          {reminders.length === 0 ? (
            <div className="orbis-surface rounded-2xl p-4 text-xs sm:text-sm" style={{ color: 'var(--text-muted)' }}>
              Aucun rappel ni alarme. Dites « ORBIS, rappelle-moi à 8h de boire de l&apos;eau ».
            </div>
          ) : (
            <div className="space-y-2">
              {reminders.slice(0, filter === 'all' ? 3 : 50).map((item) => (
                <ReminderRow
                  key={item.id}
                  item={item}
                  onToggle={onToggleReminder}
                  onDelete={onDeleteReminder}
                />
              ))}
            </div>
          )}
        </section>
      )}

      {/* Notes (#11) */}
      {(filter === 'all' || filter === 'notes') && (
        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
              Notes
            </h3>
            <span className="text-xs tabular-nums" style={{ color: 'var(--text-muted)' }}>
              {notes.length} note{notes.length > 1 ? 's' : ''}
            </span>
          </div>

          {filter === 'notes' && (
            <form onSubmit={handleNoteSubmit} className="flex items-center gap-2">
              <input
                type="text"
                value={noteDraft}
                onChange={(e) => setNoteDraft(e.target.value)}
                placeholder="Ex : Acheter du riz..."
                className="orbis-input flex-1 h-11 px-4 rounded-2xl text-sm"
              />
              <button
                type="submit"
                className="orbis-cta h-11 px-4 rounded-2xl text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
              >
                Ajouter
              </button>
            </form>
          )}

          {notes.length === 0 ? (
            <div className="orbis-surface rounded-2xl p-4 text-xs sm:text-sm" style={{ color: 'var(--text-muted)' }}>
              Aucune note. Dites « ORBIS, note : acheter du riz ».
            </div>
          ) : (
            <div className="space-y-2">
              {notes.slice(0, filter === 'all' ? 3 : 50).map((n) => (
                <NoteRow key={n.id} note={n} onDelete={onDeleteNote} />
              ))}
            </div>
          )}
        </section>
      )}

      {loading && isSignedIn && (
        <div className="space-y-3" aria-busy="true">
          {[0, 1, 2].map((i) => (
            <div key={i} className="orbis-surface h-16 rounded-2xl animate-pulse" />
          ))}
        </div>
      )}

      {isSignedIn && !loading && (filter === 'all' || filter === 'calendar') && (
        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
              Google Calendar
            </h3>
            <span className="text-xs tabular-nums" style={{ color: 'var(--text-muted)' }}>
              {events.length} rendez-vous
            </span>
          </div>
          {events.length === 0 ? (
            <div className="orbis-surface rounded-2xl p-4 text-xs sm:text-sm" style={{ color: 'var(--text-muted)' }}>
              Tu es libre aujourd&apos;hui {userName} — aucun rendez-vous à venir.
            </div>
          ) : (
            <div className="space-y-2">
              {events.slice(0, filter === 'all' ? 3 : 20).map((ev) => (
                <EventRow key={ev.id} event={ev} />
              ))}
            </div>
          )}
        </section>
      )}

      {isSignedIn && !loading && (filter === 'all' || filter === 'messages') && (
        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
              Messages (Gmail)
            </h3>
            <span className="text-xs tabular-nums" style={{ color: 'var(--text-muted)' }}>
              {messages.length} récents
            </span>
          </div>
          {messages.length === 0 ? (
            <div className="orbis-surface rounded-2xl p-4 text-xs sm:text-sm" style={{ color: 'var(--text-muted)' }}>
              Aucun message récent dans votre boîte de réception.
            </div>
          ) : (
            <div className="space-y-2">
              {messages.slice(0, filter === 'all' ? 3 : 10).map((msg) => (
                <MessageRow key={msg.id} message={msg} />
              ))}
            </div>
          )}
        </section>
      )}

      {isSignedIn && !loading && (filter === 'all' || filter === 'drive') && (
        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
              Google Drive
            </h3>
            <span className="text-xs tabular-nums" style={{ color: 'var(--text-muted)' }}>
              {driveFiles.length} fichiers
            </span>
          </div>
          {filter === 'drive' && (
            <form onSubmit={handleDriveSubmit} className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="h-4 w-4 absolute left-3.5 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-muted)' }} />
                <input
                  type="text"
                  value={driveInput}
                  onChange={(e) => setDriveInput(e.target.value)}
                  placeholder="Rechercher un fichier Drive..."
                  className="orbis-input w-full h-11 pl-10 pr-4 rounded-2xl text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={searchingDrive}
                className="orbis-cta h-11 px-4 rounded-2xl text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
              >
                {searchingDrive ? '...' : 'Chercher'}
              </button>
            </form>
          )}
          {driveFiles.length === 0 ? (
            <div className="orbis-surface rounded-2xl p-4 text-xs sm:text-sm" style={{ color: 'var(--text-muted)' }}>
              Aucun fichier trouvé dans Google Drive.
            </div>
          ) : (
            <div className="space-y-2">
              {driveFiles.slice(0, filter === 'all' ? 3 : 15).map((file) => (
                <DriveFileRow key={file.id} file={file} />
              ))}
            </div>
          )}
        </section>
      )}

      {isSignedIn && !loading && (filter === 'all' || filter === 'contacts') && (
        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
              Google Contacts
            </h3>
            <span className="text-xs tabular-nums" style={{ color: 'var(--text-muted)' }}>
              {contacts.length} contacts
            </span>
          </div>
          {contacts.length === 0 ? (
            <div className="orbis-surface rounded-2xl p-4 text-xs sm:text-sm" style={{ color: 'var(--text-muted)' }}>
              Aucun contact trouvé dans votre compte Google.
            </div>
          ) : (
            <div className="space-y-2">
              {contacts.slice(0, filter === 'all' ? 3 : 30).map((contact) => (
                <ContactRow
                  key={contact.resourceName}
                  contact={contact}
                  onCall={onCallContact}
                  onMessage={onMessageContact}
                />
              ))}
            </div>
          )}
        </section>
      )}

      {(filter === 'all' || filter === 'maps') && (
        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
              Carte & Itinéraires
            </h3>
            {safeMapsUrl && (
              <a
                href={safeMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs flex items-center gap-1"
                style={{ color: 'var(--accent-text)' }}
              >
                Ouvrir Maps <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>
          <form onSubmit={handleMapsSubmit} className="flex items-center gap-2">
            <div className="relative flex-1">
              <MapPin className="h-4 w-4 absolute left-3.5 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-muted)' }} />
              <input
                type="text"
                value={mapsInput}
                onChange={(e) => setMapsInput(e.target.value)}
                placeholder="Pharmacie, aéroport, gare..."
                className="orbis-input w-full h-11 pl-10 pr-4 rounded-2xl text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={searchingMaps}
              className="orbis-cta h-11 px-4 rounded-2xl text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
            >
              {searchingMaps ? '...' : 'Trouver'}
            </button>
          </form>
          {nearbyPlaces.length > 0 && (
            <div className="space-y-2">
              {nearbyPlaces.map((p) => (
                <PlaceRow key={p.id} place={p} />
              ))}
            </div>
          )}
        </section>
      )}

      <button
        type="button"
        onClick={onOpenVoice}
        className="orbis-cta w-full text-left rounded-3xl p-5 flex items-center justify-between gap-4 cursor-pointer transition-transform active:scale-[0.99]"
      >
        <div>
          <p className="text-base font-bold text-white leading-snug">Besoin d&apos;aide ?</p>
          <p className="text-xs text-white/85 mt-1">
            Dites simplement « ORBIS » pour lancer une commande.
          </p>
        </div>
        <div className="h-12 w-12 rounded-full bg-white text-blue-700 flex items-center justify-center shrink-0 shadow-lg">
          <Mic className="h-5 w-5" />
        </div>
      </button>
    </div>
  );
}
