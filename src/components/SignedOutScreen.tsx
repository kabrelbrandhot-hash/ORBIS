import { Calendar, FolderOpen, Mail, Users } from 'lucide-react';
import { OrbisLogo, OrbisOrb } from './OrbisOrb';

interface SignedOutScreenProps {
  onSignIn: () => void;
  isSigningIn: boolean;
  notice: string | null;
  trialExpired?: boolean;
}

const CAPABILITIES = [
  {
    icon: Calendar,
    title: 'Google Calendar',
    desc: 'Lire vos rendez-vous de demain et en ajouter par la voix.',
  },
  {
    icon: Users,
    title: 'Google Contacts',
    desc: 'Retrouver un numéro et lancer un appel instantané.',
  },
  {
    icon: FolderOpen,
    title: 'Google Drive',
    desc: 'Rechercher et ouvrir vos documents en quelques secondes.',
  },
  {
    icon: Mail,
    title: 'Gmail',
    desc: 'Écouter vos derniers messages et en envoyer avec confirmation.',
  },
];

export function SignedOutScreen({
  onSignIn,
  isSigningIn,
  notice,
  trialExpired = false,
}: SignedOutScreenProps) {
  return (
    <main
      className="relative min-h-[100dvh] w-full flex flex-col justify-between px-6 py-8 overflow-hidden"
      style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--text-primary)' }}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-[-18%] left-1/2 -translate-x-1/2 h-[520px] w-[520px] rounded-full blur-[120px]"
        style={{ background: 'var(--ambient-grad)', opacity: 'var(--ambient-opacity)' }}
      />

      <header className="relative z-10 flex items-center justify-center sm:justify-start max-w-5xl w-full mx-auto">
        <OrbisLogo size="sm" />
      </header>

      <div className="relative z-10 max-w-5xl w-full mx-auto my-8 grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-14 items-center">
        <div className="flex flex-col items-center text-center order-1">
          <OrbisOrb mode="standby" audioLevel={0} size="lg" ariaLabel="Orbe ORBIS" />
          <p
            className="mt-8 text-xs tracking-[0.22em] uppercase font-medium"
            style={{ color: 'var(--accent-text)' }}
          >
            {trialExpired ? 'Essai de 3 jours terminé' : 'En veille silencieuse'}
          </p>
          <p className="mt-2 text-sm max-w-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
            {trialExpired
              ? 'Créez ou connectez votre compte Google pour continuer à utiliser ORBIS.'
              : 'Dites simplement « ORBIS » après connexion pour réveiller votre assistant.'}
          </p>
        </div>

        <div className="flex flex-col items-center lg:items-start text-center lg:text-left order-2">
          <h1
            className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight [text-wrap:balance] leading-[1.12]"
            style={{ color: 'var(--text-primary)' }}
          >
            {trialExpired
              ? 'Créez votre compte pour continuer'
              : 'Votre assistant vocal connecté à Google'}
          </h1>
          <p
            className="mt-4 text-sm sm:text-base leading-relaxed max-w-md"
            style={{ color: 'var(--text-secondary)' }}
          >
            {trialExpired
              ? 'Votre période sans compte de 3 jours est écoulée. Connectez-vous avec Google pour débloquer ORBIS ainsi que votre agenda, vos contacts, Drive et Gmail.'
              : 'Connectez votre compte Google pour permettre à ORBIS d’accéder à votre agenda, vos contacts, vos fichiers Drive et vos messages Gmail.'}
          </p>

          <div className="mt-7 w-full grid grid-cols-1 sm:grid-cols-2 gap-3 text-left">
            {CAPABILITIES.map(({ icon: Icon, title, desc }) => (
              <div key={title} className="orbis-surface rounded-2xl p-4 flex items-start gap-3">
                <div
                  className="h-9 w-9 rounded-xl flex items-center justify-center shrink-0"
                  style={{ background: 'var(--accent-soft)', color: 'var(--accent-text)' }}
                >
                  <Icon className="h-4.5 w-4.5" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                    {title}
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                    {desc}
                  </p>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-8 flex flex-col sm:flex-row items-center gap-4 w-full sm:w-auto">
            <button
              type="button"
              onClick={onSignIn}
              disabled={isSigningIn}
              className="gsi-material-button w-full sm:w-auto"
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
          </div>

          {notice && (
            <p className="mt-4 text-xs sm:text-sm text-rose-400 bg-rose-500/10 border border-rose-400/20 rounded-xl px-4 py-2.5 max-w-md leading-relaxed">
              {notice}
            </p>
          )}
        </div>
      </div>

      <footer className="relative z-10 text-center text-xs" style={{ color: 'var(--text-muted)' }}>
        ORBIS demande toujours confirmation avant d&apos;ajouter un rendez-vous, d&apos;appeler ou d&apos;envoyer un message.
      </footer>
    </main>
  );
}
