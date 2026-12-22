import { Calendar, Mail, Phone, X } from 'lucide-react';
import type { PendingAction } from '../types/orbis';

interface ConfirmationSheetProps {
  action: PendingAction;
  isSubmitting: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmationSheet({
  action,
  isSubmitting,
  onConfirm,
  onCancel,
}: ConfirmationSheetProps) {
  const icon =
    action.type === 'create_event' ? (
      <Calendar className="h-5 w-5" />
    ) : action.type === 'send_message' ? (
      <Mail className="h-5 w-5" />
    ) : (
      <Phone className="h-5 w-5 text-emerald-500" />
    );

  const heading =
    action.type === 'create_event'
      ? 'Ajouter à Google Calendar ?'
      : action.type === 'send_message'
        ? 'Envoyer ce message ?'
        : `Appeler ${action.contactName} ?`;

  const telHref =
    action.type === 'call_contact'
      ? `tel:${action.phoneNumber.replace(/[^+\d]/g, '')}`
      : '';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-0 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="orbis-confirm-title"
    >
      <div className="animate-sheet-up orbis-surface w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden">
        <div className="w-10 h-1 bg-slate-400/30 rounded-full mx-auto mt-3 sm:hidden" />

        <div
          className="flex items-start justify-between gap-4 px-6 pt-5 pb-4 border-b"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="h-11 w-11 rounded-2xl flex items-center justify-center shrink-0"
              style={{ background: 'var(--accent-soft)', color: 'var(--accent-text)' }}
            >
              {icon}
            </div>
            <h2
              id="orbis-confirm-title"
              className="text-base sm:text-lg font-semibold leading-snug"
              style={{ color: 'var(--text-primary)' }}
            >
              {heading}
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={isSubmitting}
            aria-label="Fermer"
            className="min-h-[40px] min-w-[40px] rounded-full flex items-center justify-center cursor-pointer hover:opacity-80"
            style={{ color: 'var(--text-muted)' }}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="px-6 py-5 space-y-3 text-sm">
          {action.type === 'create_event' && (
            <div className="space-y-2.5">
              <div
                className="flex justify-between gap-4 py-1.5 border-b"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <span style={{ color: 'var(--text-muted)' }}>Titre</span>
                <span className="font-medium text-right" style={{ color: 'var(--text-primary)' }}>
                  {action.title}
                </span>
              </div>
              <div
                className="flex justify-between gap-4 py-1.5 border-b"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <span style={{ color: 'var(--text-muted)' }}>Date</span>
                <span className="font-mono tabular-nums" style={{ color: 'var(--text-primary)' }}>
                  {action.date}
                </span>
              </div>
              <div
                className="flex justify-between gap-4 py-1.5 border-b"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <span style={{ color: 'var(--text-muted)' }}>Heure</span>
                <span className="font-mono tabular-nums" style={{ color: 'var(--text-primary)' }}>
                  {action.startTime} ({action.durationMinutes} min)
                </span>
              </div>
            </div>
          )}

          {action.type === 'send_message' && (
            <div className="space-y-2.5">
              <div
                className="flex justify-between gap-4 py-1.5 border-b"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <span className="shrink-0" style={{ color: 'var(--text-muted)' }}>
                  À
                </span>
                <span className="font-medium text-right truncate" style={{ color: 'var(--text-primary)' }}>
                  {action.recipientName} ({action.recipientEmail})
                </span>
              </div>
              <div
                className="flex justify-between gap-4 py-1.5 border-b"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <span className="shrink-0" style={{ color: 'var(--text-muted)' }}>
                  Objet
                </span>
                <span className="text-right" style={{ color: 'var(--text-primary)' }}>
                  {action.subject}
                </span>
              </div>
              <div className="pt-1">
                <p className="text-xs mb-1.5" style={{ color: 'var(--text-muted)' }}>
                  Message
                </p>
                <p
                  className="orbis-surface-2 rounded-2xl p-3.5 whitespace-pre-wrap leading-relaxed"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {action.body}
                </p>
              </div>
            </div>
          )}

          {action.type === 'call_contact' && (
            <div className="space-y-2 text-center py-2">
              <p className="text-base font-semibold" style={{ color: 'var(--text-primary)' }}>
                {action.contactName}
              </p>
              <p className="text-lg font-mono tabular-nums" style={{ color: 'var(--accent-text)' }}>
                {action.phoneNumber}
              </p>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Appuyer sur « Appeler » ouvre votre composeur téléphonique.
              </p>
            </div>
          )}
        </div>

        <div className="px-6 pb-6 pt-2 flex items-center gap-3 pb-safe">
          <button
            type="button"
            onClick={onCancel}
            disabled={isSubmitting}
            className="orbis-surface-2 flex-1 h-12 rounded-2xl text-sm font-medium cursor-pointer whitespace-nowrap"
            style={{ color: 'var(--text-primary)' }}
          >
            Annuler
          </button>

          {action.type === 'call_contact' ? (
            <a
              href={telHref}
              onClick={onConfirm}
              className="orbis-cta flex-1 h-12 rounded-2xl text-sm font-semibold text-white flex items-center justify-center gap-2 whitespace-nowrap"
            >
              <Phone className="h-4 w-4" />
              Appeler
            </a>
          ) : (
            <button
              type="button"
              onClick={onConfirm}
              disabled={isSubmitting}
              className="orbis-cta flex-1 h-12 rounded-2xl text-sm font-semibold text-white disabled:opacity-60 cursor-pointer whitespace-nowrap"
            >
              {isSubmitting
                ? 'Envoi...'
                : action.type === 'create_event'
                  ? 'Confirmer'
                  : 'Envoyer'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
