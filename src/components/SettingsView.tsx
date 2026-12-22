import { useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Check,
  Clock,
  LogOut,
  Mic,
  Palette,
  Trash2,
  User as UserIcon,
  Volume2,
} from 'lucide-react';
import type { OrbisSettings, ThemeMode } from '../types/orbis';

interface SettingsViewProps {
  settings: OrbisSettings;
  user: User | null;
  daysRemaining: number;
  trialExpired: boolean;
  isSigningIn: boolean;
  authNotice: string | null;
  onUpdateSettings: (patch: Partial<OrbisSettings>) => void;
  onTestVoice: () => void;
  onClearHistory: () => void;
  onSignIn: () => void;
  onSignOut: () => void;
}

const THEMES: Array<{ id: ThemeMode; label: string; desc: string; swatch: string }> = [
  {
    id: 'jarvis',
    label: 'Thème Jarvis',
    desc: 'Noir, bleu électrique et violet',
    swatch: 'linear-gradient(135deg, #05060b 0%, #3b82f6 52%, #8b5cf6 100%)',
  },
  {
    id: 'light',
    label: 'Thème Clair',
    desc: 'Blanc lumineux et bleu',
    swatch: 'linear-gradient(135deg, #ffffff 0%, #dbeafe 52%, #2563eb 100%)',
  },
  {
    id: 'dark',
    label: 'Thème Sombre simple',
    desc: 'Noir sobre et gris',
    swatch: 'linear-gradient(135deg, #09090b 0%, #3f3f46 58%, #a1a1aa 100%)',
  },
];

export function SettingsView({
  settings,
  user,
  daysRemaining,
  trialExpired,
  isSigningIn,
  authNotice,
  onUpdateSettings,
  onTestVoice,
  onClearHistory,
  onSignIn,
  onSignOut,
}: SettingsViewProps) {
  const [nameDraft, setNameDraft] = useState(settings.userName);
  const [savedFlag, setSavedFlag] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);

  const handleSaveName = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = nameDraft.trim() || 'ST';
    onUpdateSettings({ userName: cleaned });
    setNameDraft(cleaned);
    setSavedFlag(true);
    window.setTimeout(() => setSavedFlag(false), 1800);
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-2xl font-bold tracking-tight" style={{ color: 'var(--text-primary)' }}>
          Paramètres
        </h2>
        <p className="text-xs sm:text-sm mt-0.5" style={{ color: 'var(--text-muted)' }}>
          Personnalisez ORBIS, sa voix, son thème et votre compte Google.
        </p>
      </div>

      {/* Account & 3-day trial card */}
      <section className="orbis-surface rounded-3xl p-5 space-y-4">
        {user ? (
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3.5 min-w-0">
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || 'Profil Google'}
                  referrerPolicy="no-referrer"
                  className="h-12 w-12 rounded-full object-cover border border-white/15 shrink-0"
                />
              ) : (
                <div
                  className="h-12 w-12 rounded-full flex items-center justify-center shrink-0"
                  style={{ background: 'var(--accent-soft)', color: 'var(--accent-text)' }}
                >
                  <UserIcon className="h-5 w-5" />
                </div>
              )}
              <div className="min-w-0">
                <p className="text-sm font-bold truncate" style={{ color: 'var(--text-primary)' }}>
                  {user.displayName || 'Compte Google'}
                </p>
                <p className="text-xs truncate" style={{ color: 'var(--text-muted)' }}>
                  {user.email}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onSignOut}
              className="min-h-[40px] px-3.5 rounded-2xl border border-rose-400/30 bg-rose-500/10 text-xs font-semibold text-rose-400 flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap"
            >
              <LogOut className="h-3.5 w-3.5" />
              Déconnexion
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex items-start gap-3">
              <div
                className="h-10 w-10 rounded-xl flex items-center justify-center shrink-0"
                style={{ background: 'var(--accent-soft)', color: 'var(--accent-text)' }}
              >
                <Clock className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                  {trialExpired
                    ? 'Période d’essai terminée'
                    : `Mode sans compte · ${daysRemaining} jour${daysRemaining > 1 ? 's' : ''} restant${daysRemaining > 1 ? 's' : ''}`}
                </p>
                <p className="text-xs mt-1 leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                  Connectez votre compte Google pour synchroniser Calendar, Contacts, Drive et Gmail sans limite de durée.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onSignIn}
              disabled={isSigningIn}
              className="gsi-material-button w-full"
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
                <span className="whitespace-nowrap">
                  {isSigningIn ? 'Connexion en cours...' : 'Se connecter avec Google'}
                </span>
              </div>
            </button>

            {authNotice && (
              <p className="text-xs text-rose-400 bg-rose-500/10 border border-rose-400/20 rounded-xl px-3.5 py-2.5 leading-relaxed">
                {authNotice}
              </p>
            )}
          </div>
        )}
      </section>

      {/* User Name */}
      <section className="orbis-surface rounded-3xl p-5 space-y-3">
        <div className="flex items-center gap-2.5">
          <UserIcon className="h-4.5 w-4.5" style={{ color: 'var(--accent-text)' }} />
          <h3 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
            Nom de l&apos;utilisateur
          </h3>
        </div>
        <form onSubmit={handleSaveName} className="flex items-center gap-2">
          <input
            type="text"
            value={nameDraft}
            onChange={(e) => setNameDraft(e.target.value)}
            maxLength={32}
            placeholder="ST"
            className="orbis-input flex-1 h-11 px-4 rounded-2xl text-sm"
          />
          <button
            type="submit"
            className="orbis-cta h-11 px-5 rounded-2xl text-xs font-semibold text-white cursor-pointer whitespace-nowrap flex items-center gap-1.5"
          >
            {savedFlag ? <Check className="h-4 w-4" /> : null}
            {savedFlag ? 'Enregistré' : 'Sauver'}
          </button>
        </form>
        <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
          ORBIS dira : « Salut {nameDraft.trim() || 'ST'}, je suis prêt, que puis-je faire pour toi ? »
        </p>
      </section>

      {/* 3 Themes */}
      <section className="orbis-surface rounded-3xl p-5 space-y-3">
        <div className="flex items-center gap-2.5">
          <Palette className="h-4.5 w-4.5" style={{ color: 'var(--accent-text)' }} />
          <h3 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
            Thème de l&apos;application
          </h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {THEMES.map((t) => {
            const active = settings.theme === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => onUpdateSettings({ theme: t.id })}
                className="orbis-surface-2 rounded-2xl p-3.5 text-left transition-all cursor-pointer"
                style={{
                  borderColor: active ? 'var(--accent-primary)' : 'var(--border-subtle)',
                  boxShadow: active ? '0 0 0 1px var(--accent-primary)' : 'none',
                }}
              >
                <div
                  className="h-8 w-full rounded-xl mb-2.5 border border-black/10"
                  style={{ background: t.swatch }}
                />
                <p className="text-xs font-bold" style={{ color: 'var(--text-primary)' }}>
                  {t.label}
                </p>
                <p className="text-[11px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
                  {t.desc}
                </p>
              </button>
            );
          })}
        </div>
        <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
          Astuce vocale : dites « ORBIS, mets le thème clair ».
        </p>
      </section>

      {/* Voice & Magic Wake Word */}
      <section className="orbis-surface rounded-3xl p-5 space-y-4">
        <div className="flex items-center gap-2.5">
          <Volume2 className="h-4.5 w-4.5" style={{ color: 'var(--accent-text)' }} />
          <h3 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
            Voix d&apos;ORBIS
          </h3>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          {(
            [
              { id: 'male', label: 'Voix Homme' },
              { id: 'female', label: 'Voix Femme' },
            ] as const
          ).map((opt) => {
            const active = settings.voiceGender === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onUpdateSettings({ voiceGender: opt.id })}
                className="h-11 rounded-2xl text-xs font-semibold cursor-pointer transition-all"
                style={{
                  background: active ? 'var(--accent-soft)' : 'var(--bg-surface-2)',
                  color: active ? 'var(--accent-text)' : 'var(--text-secondary)',
                  border: `1px solid ${active ? 'var(--accent-primary)' : 'var(--border-subtle)'}`,
                }}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-between gap-3 pt-1">
          <button
            type="button"
            onClick={onTestVoice}
            className="orbis-surface-2 h-10 px-4 rounded-xl text-xs font-semibold cursor-pointer"
            style={{ color: 'var(--text-primary)' }}
          >
            Tester la voix
          </button>
          <button
            type="button"
            onClick={() => onUpdateSettings({ voiceOutputEnabled: !settings.voiceOutputEnabled })}
            className="orbis-surface-2 h-10 px-4 rounded-xl text-xs font-semibold cursor-pointer"
            style={{ color: settings.voiceOutputEnabled ? 'var(--accent-text)' : 'var(--text-muted)' }}
          >
            {settings.voiceOutputEnabled ? 'Voix activée' : 'Voix coupée'}
          </button>
        </div>

        <div className="pt-3 border-t flex items-center justify-between gap-4" style={{ borderColor: 'var(--border-subtle)' }}>
          <div className="flex items-start gap-2.5">
            <Mic className="h-4.5 w-4.5 mt-0.5 shrink-0" style={{ color: 'var(--accent-text)' }} />
            <div>
              <p className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                Phrase magique « ORBIS »
              </p>
              <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                ORBIS attend en silence jusqu&apos;à ce que vous disiez son nom.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onUpdateSettings({ wakeWordEnabled: !settings.wakeWordEnabled })}
            aria-label="Activer ou désactiver la phrase magique ORBIS"
            className="h-7 w-12 rounded-full p-0.5 transition-colors cursor-pointer shrink-0"
            style={{
              background: settings.wakeWordEnabled
                ? 'var(--accent-primary)'
                : 'rgba(148,163,184,0.32)',
            }}
          >
            <span
              className={`block h-6 w-6 rounded-full bg-white shadow transition-transform ${
                settings.wakeWordEnabled ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>
      </section>

      {/* Erase History */}
      <section className="orbis-surface rounded-3xl p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
            Effacer l&apos;historique
          </p>
          <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
            Supprime toutes les conversations enregistrées sur cet appareil.
          </p>
        </div>
        {confirmClear ? (
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setConfirmClear(false)}
              className="h-10 px-3.5 rounded-xl text-xs font-semibold orbis-surface-2 cursor-pointer"
              style={{ color: 'var(--text-primary)' }}
            >
              Annuler
            </button>
            <button
              type="button"
              onClick={() => {
                onClearHistory();
                setConfirmClear(false);
              }}
              className="h-10 px-3.5 rounded-xl bg-rose-600 text-white text-xs font-semibold cursor-pointer"
            >
              Confirmer
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmClear(true)}
            className="min-h-[42px] px-4 rounded-2xl border border-rose-400/30 bg-rose-500/10 text-xs font-semibold text-rose-400 hover:bg-rose-500/20 flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Effacer
          </button>
        )}
      </section>
    </div>
  );
}
