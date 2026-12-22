import { useState } from 'react';
import {
  ChevronLeft,
  ExternalLink,
  Keyboard,
  Mic,
  Navigation,
  Send,
  Square,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { ConversationEntry, VoiceMode } from '../types/orbis';
import { getSafeExternalUrl } from '../utils/format';
import { OrbisOrb } from './OrbisOrb';
import {
  ContactRow,
  DriveFileRow,
  EventRow,
  MessageRow,
  NoteRow,
  PlaceRow,
  ReminderRow,
  SourcesList,
  WeatherCard,
} from './ResultCards';
import { WaveformBars } from './WaveformBars';

interface ConversationViewProps {
  mode: VoiceMode;
  isAwake: boolean;
  isMicActive: boolean;
  wakeWordEnabled: boolean;
  audioLevel: number;
  liveTranscript: string;
  entries: ConversationEntry[];
  voiceOutputEnabled: boolean;
  isSubmittingText: boolean;
  onBack?: () => void;
  onToggleMic: () => void;
  onToggleVoiceOutput: () => void;
  onSendTextCommand: (text: string) => Promise<void>;
  onCallContact: (name: string, phone: string) => void;
  onMessageContact: (name: string, email: string) => void;
  onSignIn: () => void;
  onDeleteNote?: (id: string) => void;
  onToggleReminder?: (id: string) => void;
  onDeleteReminder?: (id: string) => void;
}

const SUGGESTIONS = [
  'ORBIS',
  "J'ai quoi demain ?",
  'Météo à Bangui demain',
  "Rappelle-moi à 8h de boire de l'eau",
  'Note : acheter du riz',
  'Mets le thème clair',
  "Guide-moi à l'aéroport",
  'Cherche sur internet actualités foot',
];

export function ConversationView({
  mode,
  isAwake,
  isMicActive,
  wakeWordEnabled,
  audioLevel,
  liveTranscript,
  entries,
  voiceOutputEnabled,
  isSubmittingText,
  onBack,
  onToggleMic,
  onToggleVoiceOutput,
  onSendTextCommand,
  onCallContact,
  onMessageContact,
  onSignIn,
  onDeleteNote,
  onToggleReminder,
  onDeleteReminder,
}: ConversationViewProps) {
  const [showKeyboard, setShowKeyboard] = useState(false);
  const [draft, setDraft] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = draft.trim();
    if (!cleaned || isSubmittingText) return;
    setDraft('');
    await onSendTextCommand(cleaned);
  };

  const stateText =
    mode === 'speaking'
      ? 'ORBIS répond...'
      : mode === 'thinking'
        ? 'Analyse en cours...'
        : isMicActive && isAwake
          ? 'À l’écoute...'
          : isMicActive && wakeWordEnabled
            ? 'En veille · Dites « ORBIS »'
            : 'Micro en pause';

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between gap-3 mb-4">
        {onBack ? (
          <button
            type="button"
            onClick={onBack}
            aria-label="Retour à l'accueil"
            className="orbis-surface min-h-[44px] min-w-[44px] rounded-2xl flex items-center justify-center cursor-pointer"
            style={{ color: 'var(--text-secondary)' }}
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
        ) : (
          <div className="w-11" />
        )}

        <div className="text-center min-w-0">
          <p className="font-display text-sm font-bold tracking-[0.2em]" style={{ color: 'var(--text-primary)' }}>
            ORBIS
          </p>
          <p className="text-xs mt-0.5" style={{ color: 'var(--accent-text)' }}>
            {stateText}
          </p>
        </div>

        <button
          type="button"
          onClick={onToggleVoiceOutput}
          aria-label={voiceOutputEnabled ? 'Couper la voix ORBIS' : 'Activer la voix ORBIS'}
          className="orbis-surface min-h-[44px] min-w-[44px] rounded-2xl flex items-center justify-center cursor-pointer"
          style={{ color: 'var(--text-secondary)' }}
        >
          {voiceOutputEnabled ? <Volume2 className="h-4.5 w-4.5" /> : <VolumeX className="h-4.5 w-4.5" />}
        </button>
      </div>

      <div className="flex flex-col items-center">
        <OrbisOrb
          mode={mode}
          audioLevel={audioLevel}
          size="md"
          onClick={onToggleMic}
          ariaLabel={isMicActive ? 'Mettre le micro en pause' : 'Activer le micro'}
        />

        <div className="orbis-surface w-full mt-5 rounded-3xl p-4 min-h-[72px] flex items-center justify-center text-center">
          <p className="text-sm sm:text-base leading-relaxed max-w-md" style={{ color: 'var(--text-primary)' }}>
            {liveTranscript
              ? liveTranscript
              : entries.length > 0
                ? entries[entries.length - 1].text
                : isAwake || !wakeWordEnabled
                  ? 'Je vous écoute. Demandez la météo, un rappel, une note, une recherche web ou un service Google.'
                  : 'ORBIS attend en silence. Dites « ORBIS » pour le réveiller.'}
          </p>
        </div>

        <WaveformBars mode={mode} audioLevel={audioLevel} className="w-full mt-5" />
      </div>

      <div className="mt-4 flex items-center justify-center gap-6">
        <button
          type="button"
          onClick={() => setShowKeyboard((v) => !v)}
          className="flex flex-col items-center gap-1.5 cursor-pointer"
          style={{ color: showKeyboard ? 'var(--accent-text)' : 'var(--text-muted)' }}
        >
          <span
            className="orbis-surface h-12 w-12 rounded-2xl flex items-center justify-center"
            style={{
              background: showKeyboard ? 'var(--accent-soft)' : 'var(--bg-surface)',
              borderColor: showKeyboard ? 'var(--accent-primary)' : 'var(--border-subtle)',
            }}
          >
            <Keyboard className="h-5 w-5" />
          </span>
          <span className="text-[11px] font-medium">Écrire</span>
        </button>

        <button
          type="button"
          onClick={onToggleMic}
          aria-label={isMicActive ? 'Arrêter le micro' : 'Démarrer le micro'}
          className="orbis-cta relative h-20 w-20 rounded-full flex items-center justify-center cursor-pointer transition-transform active:scale-95"
        >
          <span
            aria-hidden="true"
            className="absolute inset-[-6px] rounded-full border"
            style={{ borderColor: 'var(--border-strong)' }}
          />
          {isMicActive ? (
            <Square className="h-7 w-7 text-white fill-white rounded-[4px]" />
          ) : (
            <Mic className="h-8 w-8 text-white" />
          )}
        </button>

        <button
          type="button"
          onClick={onToggleVoiceOutput}
          className="flex flex-col items-center gap-1.5 cursor-pointer"
          style={{ color: voiceOutputEnabled ? 'var(--accent-text)' : 'var(--text-muted)' }}
        >
          <span
            className="orbis-surface h-12 w-12 rounded-2xl flex items-center justify-center"
            style={{
              background: voiceOutputEnabled ? 'var(--accent-soft)' : 'var(--bg-surface)',
              borderColor: voiceOutputEnabled ? 'var(--accent-primary)' : 'var(--border-subtle)',
            }}
          >
            {voiceOutputEnabled ? <Volume2 className="h-5 w-5" /> : <VolumeX className="h-5 w-5" />}
          </span>
          <span className="text-[11px] font-medium">Voix</span>
        </button>
      </div>

      {showKeyboard && (
        <form onSubmit={handleSubmit} className="mt-5 flex items-center gap-2">
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Ex : ORBIS, il fait quel temps à Bangui ?"
            className="orbis-input flex-1 h-12 px-4 rounded-2xl text-sm"
            autoFocus
          />
          <button
            type="submit"
            disabled={!draft.trim() || isSubmittingText}
            aria-label="Envoyer la commande"
            className="orbis-cta h-12 w-12 rounded-2xl text-white flex items-center justify-center disabled:opacity-50 cursor-pointer shrink-0"
          >
            <Send className="h-4.5 w-4.5" />
          </button>
        </form>
      )}

      <div className="mt-5 flex items-center gap-2 overflow-x-auto pb-1 -mx-1 px-1">
        {SUGGESTIONS.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => onSendTextCommand(s)}
            className="orbis-surface min-h-[38px] px-3.5 rounded-full text-xs font-medium cursor-pointer whitespace-nowrap shrink-0 transition-opacity hover:opacity-85"
            style={{ color: 'var(--text-secondary)' }}
          >
            {s}
          </button>
        ))}
      </div>

      {entries.length > 0 && (
        <div className="mt-6 space-y-3">
          {[...entries]
            .slice(-12)
            .reverse()
            .map((entry) => {
              const dirUrl = getSafeExternalUrl(entry.mapsDirectionsUrl);
              const searchUrl = getSafeExternalUrl(entry.mapsSearchUrl);

              return (
                <div
                  key={entry.id}
                  className={`orbis-surface rounded-3xl p-4 ${
                    entry.role === 'user' ? 'ml-6' : 'mr-2'
                  }`}
                  style={{
                    borderColor: entry.isError
                      ? 'rgba(244,63,94,0.35)'
                      : entry.role === 'user'
                        ? 'var(--border-strong)'
                        : 'var(--border-subtle)',
                  }}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span
                      className="text-[11px] font-semibold tracking-wider uppercase"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      {entry.role === 'user' ? 'Vous' : 'ORBIS'}
                      {entry.actionTag ? ` · ${entry.actionTag}` : ''}
                    </span>
                    <span className="text-[11px] tabular-nums" style={{ color: 'var(--text-muted)' }}>
                      {entry.timestamp}
                    </span>
                  </div>

                  <p className="text-sm leading-relaxed" style={{ color: 'var(--text-primary)' }}>
                    {entry.text}
                  </p>

                  {entry.needsGoogleSignIn && (
                    <button
                      type="button"
                      onClick={onSignIn}
                      className="gsi-material-button mt-3"
                    >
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
                        <span className="whitespace-nowrap">Connecter Google</span>
                      </div>
                    </button>
                  )}

                  {entry.weather && (
                    <div className="mt-3">
                      <WeatherCard weather={entry.weather} />
                    </div>
                  )}

                  {entry.events && entry.events.length > 0 && (
                    <div className="mt-3 space-y-2">
                      {entry.events.map((ev) => (
                        <EventRow key={ev.id} event={ev} />
                      ))}
                    </div>
                  )}

                  {entry.contacts && entry.contacts.length > 0 && (
                    <div className="mt-3 space-y-2">
                      {entry.contacts.map((c) => (
                        <ContactRow
                          key={c.resourceName}
                          contact={c}
                          onCall={onCallContact}
                          onMessage={onMessageContact}
                        />
                      ))}
                    </div>
                  )}

                  {entry.driveFiles && entry.driveFiles.length > 0 && (
                    <div className="mt-3 space-y-2">
                      {entry.driveFiles.map((f) => (
                        <DriveFileRow key={f.id} file={f} />
                      ))}
                    </div>
                  )}

                  {entry.messages && entry.messages.length > 0 && (
                    <div className="mt-3 space-y-2">
                      {entry.messages.map((m) => (
                        <MessageRow key={m.id} message={m} />
                      ))}
                    </div>
                  )}

                  {entry.reminders && entry.reminders.length > 0 && (
                    <div className="mt-3 space-y-2">
                      {entry.reminders.map((r) => (
                        <ReminderRow
                          key={r.id}
                          item={r}
                          onToggle={onToggleReminder}
                          onDelete={onDeleteReminder}
                        />
                      ))}
                    </div>
                  )}

                  {entry.notes && entry.notes.length > 0 && (
                    <div className="mt-3 space-y-2">
                      {entry.notes.map((n) => (
                        <NoteRow key={n.id} note={n} onDelete={onDeleteNote} />
                      ))}
                    </div>
                  )}

                  {entry.places && entry.places.length > 0 && (
                    <div className="mt-3 space-y-2">
                      {entry.places.map((p) => (
                        <PlaceRow key={p.id} place={p} />
                      ))}
                    </div>
                  )}

                  {entry.sources && entry.sources.length > 0 && (
                    <SourcesList sources={entry.sources} />
                  )}

                  {dirUrl && (
                    <a
                      href={dirUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="orbis-cta mt-3 inline-flex items-center gap-2 px-4 h-10 rounded-xl text-xs font-semibold text-white"
                    >
                      <Navigation className="h-3.5 w-3.5" />
                      Lancer la navigation vers « {entry.mapsQuery || 'destination'} »
                    </a>
                  )}

                  {searchUrl && !dirUrl && (
                    <a
                      href={searchUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold"
                      style={{ color: 'var(--accent-text)' }}
                    >
                      Ouvrir « {entry.mapsQuery || 'lieux'} » dans Google Maps
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )}
                </div>
              );
            })}
        </div>
      )}
    </div>
  );
}
