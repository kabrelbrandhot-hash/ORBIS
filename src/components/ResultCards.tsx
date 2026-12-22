import {
  AlarmClock,
  Bell,
  Calendar,
  CloudSun,
  ExternalLink,
  FileText,
  Globe,
  Mail,
  MapPin,
  Navigation,
  Phone,
  Send,
  StickyNote,
  Trash2,
} from 'lucide-react';
import type {
  CalendarEventItem,
  ContactItem,
  DriveFileItem,
  MessageItem,
  NearbyPlace,
  NoteItem,
  ReminderItem,
  SearchSource,
  WeatherInfo,
} from '../types/orbis';
import {
  formatDistance,
  formatDriveMimeLabel,
  formatEventDay,
  formatEventTime,
  formatFileSize,
  formatMessageDate,
  getSafeExternalUrl,
} from '../utils/format';

export function EventRow({ event }: { event: CalendarEventItem }) {
  const href = getSafeExternalUrl(event.htmlLink);
  const timeStr = formatEventTime(event.start, event.end, event.isAllDay);
  const dayStr = formatEventDay(event.start);

  return (
    <div className="orbis-surface-2 rounded-2xl p-3.5 flex items-center gap-3.5">
      <div
        className="h-10 w-10 rounded-xl flex items-center justify-center shrink-0"
        style={{ background: 'var(--accent-soft)', color: 'var(--accent-text)' }}
      >
        <Calendar className="h-4.5 w-4.5" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold truncate" style={{ color: 'var(--text-primary)' }}>
          {event.summary}
        </p>
        <p className="mt-0.5 text-xs truncate tabular-nums" style={{ color: 'var(--text-muted)' }}>
          {dayStr}
          {timeStr ? ` · ${timeStr}` : ''}
          {event.location ? ` · ${event.location}` : ''}
        </p>
      </div>
      {href && (
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Ouvrir dans Google Calendar"
          className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center transition-colors shrink-0 hover:opacity-80"
          style={{ color: 'var(--text-muted)' }}
        >
          <ExternalLink className="h-4 w-4" />
        </a>
      )}
    </div>
  );
}

export function ContactRow({
  contact,
  onCall,
  onMessage,
}: {
  contact: ContactItem;
  onCall?: (name: string, phone: string) => void;
  onMessage?: (name: string, email: string) => void;
}) {
  const primaryPhone = contact.phoneNumbers[0];
  const primaryEmail = contact.emails[0];
  const initials = contact.displayName
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  return (
    <div className="orbis-surface-2 rounded-2xl p-3.5 flex items-center gap-3.5">
      {contact.photoUrl ? (
        <img
          src={contact.photoUrl}
          alt={contact.displayName}
          referrerPolicy="no-referrer"
          className="h-10 w-10 rounded-full object-cover shrink-0 border border-white/10"
        />
      ) : (
        <div
          className="h-10 w-10 rounded-full text-xs font-semibold flex items-center justify-center shrink-0"
          style={{ background: 'var(--accent-soft)', color: 'var(--accent-text)' }}
        >
          {initials || '?'}
        </div>
      )}

      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold truncate" style={{ color: 'var(--text-primary)' }}>
          {contact.displayName}
        </p>
        <p
          className="mt-0.5 text-xs truncate font-mono tabular-nums"
          style={{ color: 'var(--text-muted)' }}
        >
          {primaryPhone || primaryEmail || 'Aucune coordonnée'}
        </p>
      </div>

      <div className="flex items-center gap-1 shrink-0">
        {primaryPhone && (
          <button
            type="button"
            onClick={() => onCall?.(contact.displayName, primaryPhone)}
            aria-label={`Appeler ${contact.displayName}`}
            className="min-h-[40px] min-w-[40px] rounded-xl bg-emerald-500/15 text-emerald-500 hover:bg-emerald-500/25 flex items-center justify-center transition-colors cursor-pointer"
          >
            <Phone className="h-4 w-4" />
          </button>
        )}
        {primaryEmail && (
          <button
            type="button"
            onClick={() => onMessage?.(contact.displayName, primaryEmail)}
            aria-label={`Envoyer un message à ${contact.displayName}`}
            className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center transition-colors cursor-pointer"
            style={{ background: 'var(--accent-soft)', color: 'var(--accent-text)' }}
          >
            <Send className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
}

export function DriveFileRow({ file }: { file: DriveFileItem }) {
  const href = getSafeExternalUrl(file.webViewLink);
  const typeLabel = formatDriveMimeLabel(file.mimeType);
  const sizeLabel = formatFileSize(file.size);
  const modDate = file.modifiedTime ? formatMessageDate(file.modifiedTime) : '';

  const content = (
    <div className="orbis-surface-2 rounded-2xl p-3.5 flex items-center gap-3.5 transition-opacity hover:opacity-90">
      <div
        className="h-10 w-10 rounded-xl flex items-center justify-center shrink-0"
        style={{ background: 'var(--accent-soft)', color: 'var(--accent-text)' }}
      >
        <FileText className="h-4.5 w-4.5" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold truncate" style={{ color: 'var(--text-primary)' }}>
          {file.name}
        </p>
        <p className="mt-0.5 text-xs truncate tabular-nums" style={{ color: 'var(--text-muted)' }}>
          {typeLabel}
          {sizeLabel ? ` · ${sizeLabel}` : ''}
          {modDate ? ` · ${modDate}` : ''}
        </p>
      </div>
      {href && <ExternalLink className="h-4 w-4 shrink-0" style={{ color: 'var(--text-muted)' }} />}
    </div>
  );

  if (href) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className="block">
        {content}
      </a>
    );
  }
  return content;
}

export function MessageRow({ message }: { message: MessageItem }) {
  const dateLabel = formatMessageDate(message.date);

  return (
    <div className="orbis-surface-2 rounded-2xl p-3.5 flex items-start gap-3.5">
      <div
        className="h-10 w-10 rounded-xl flex items-center justify-center shrink-0 mt-0.5"
        style={{ background: 'var(--accent-soft)', color: 'var(--accent-text)' }}
      >
        <Mail className="h-4.5 w-4.5" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2">
          <p
            className={`text-sm truncate ${message.unread ? 'font-bold' : 'font-semibold'}`}
            style={{ color: 'var(--text-primary)' }}
          >
            {message.from}
          </p>
          <span className="text-[11px] tabular-nums shrink-0" style={{ color: 'var(--text-muted)' }}>
            {dateLabel}
          </span>
        </div>
        <p className="text-xs font-medium truncate mt-0.5" style={{ color: 'var(--accent-text)' }}>
          {message.subject}
        </p>
        {message.snippet && (
          <p
            className="text-xs line-clamp-2 mt-1 leading-relaxed"
            style={{ color: 'var(--text-muted)' }}
          >
            {message.snippet}
          </p>
        )}
      </div>
    </div>
  );
}

export function PlaceRow({ place }: { place: NearbyPlace }) {
  const dist = formatDistance(place.distanceMeters);
  const dirHref = getSafeExternalUrl(place.directionsUrl);
  const mapHref = getSafeExternalUrl(place.mapsUrl);

  return (
    <div className="orbis-surface-2 rounded-2xl p-3.5 flex items-center gap-3.5">
      <div
        className="h-10 w-10 rounded-xl flex items-center justify-center shrink-0"
        style={{ background: 'var(--accent-soft)', color: 'var(--accent-text)' }}
      >
        <MapPin className="h-4.5 w-4.5" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold truncate" style={{ color: 'var(--text-primary)' }}>
          {place.name}
        </p>
        <p className="mt-0.5 text-xs truncate" style={{ color: 'var(--text-muted)' }}>
          {dist ? `${dist} · ` : ''}
          {place.address}
        </p>
      </div>
      <div className="flex items-center gap-1 shrink-0">
        {dirHref && (
          <a
            href={dirHref}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[40px] px-3 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-opacity hover:opacity-85 whitespace-nowrap"
            style={{ background: 'var(--accent-soft)', color: 'var(--accent-text)' }}
          >
            <Navigation className="h-3.5 w-3.5" />
            Trajet
          </a>
        )}
        {mapHref && !dirHref && (
          <a
            href={mapHref}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Voir sur la carte"
            className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center"
            style={{ background: 'var(--accent-soft)', color: 'var(--accent-text)' }}
          >
            <ExternalLink className="h-4 w-4" />
          </a>
        )}
      </div>
    </div>
  );
}

export function WeatherCard({ weather }: { weather: WeatherInfo }) {
  return (
    <div className="orbis-surface-2 rounded-2xl p-4 flex items-center justify-between gap-4">
      <div className="flex items-center gap-3.5 min-w-0">
        <div
          className="h-12 w-12 rounded-2xl flex items-center justify-center shrink-0"
          style={{ background: 'var(--accent-soft)', color: 'var(--accent-text)' }}
        >
          <CloudSun className="h-6 w-6" />
        </div>
        <div className="min-w-0">
          <p className="text-sm font-bold truncate" style={{ color: 'var(--text-primary)' }}>
            {weather.city}
            {weather.country ? `, ${weather.country}` : ''}
          </p>
          <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
            {weather.dayLabel} · {weather.description}
          </p>
          <p className="text-[11px] mt-1 tabular-nums" style={{ color: 'var(--text-secondary)' }}>
            {weather.tempMin !== undefined && weather.tempMax !== undefined
              ? `Min ${weather.tempMin}° · Max ${weather.tempMax}°`
              : ''}
            {weather.precipitationProb !== undefined
              ? ` · Pluie ${weather.precipitationProb}%`
              : ''}
            {weather.windKmh !== undefined ? ` · Vent ${weather.windKmh} km/h` : ''}
          </p>
        </div>
      </div>
      <div
        className="text-3xl font-display font-bold tabular-nums shrink-0"
        style={{ color: 'var(--text-primary)' }}
      >
        {weather.temperature}°
      </div>
    </div>
  );
}

export function ReminderRow({
  item,
  onToggle,
  onDelete,
}: {
  item: ReminderItem;
  onToggle?: (id: string) => void;
  onDelete?: (id: string) => void;
}) {
  return (
    <div className="orbis-surface-2 rounded-2xl p-3.5 flex items-center gap-3">
      <div
        className="h-10 w-10 rounded-xl flex items-center justify-center shrink-0"
        style={{ background: 'var(--accent-soft)', color: 'var(--accent-text)' }}
      >
        {item.kind === 'alarm' ? (
          <AlarmClock className="h-4.5 w-4.5" />
        ) : (
          <Bell className="h-4.5 w-4.5" />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p
          className={`text-sm font-semibold truncate ${item.enabled ? '' : 'opacity-50 line-through'}`}
          style={{ color: 'var(--text-primary)' }}
        >
          {item.text}
        </p>
        <p className="text-xs font-mono tabular-nums mt-0.5" style={{ color: 'var(--text-muted)' }}>
          {item.kind === 'alarm' ? 'Alarme' : 'Rappel'} · {item.date} · {item.time}
          {item.triggered ? ' · Sonné' : ''}
        </p>
      </div>
      <div className="flex items-center gap-1 shrink-0">
        {onToggle && (
          <button
            type="button"
            onClick={() => onToggle(item.id)}
            aria-label={item.enabled ? 'Désactiver' : 'Activer'}
            className="h-7 w-12 rounded-full p-0.5 transition-colors cursor-pointer"
            style={{
              background: item.enabled ? 'var(--accent-primary)' : 'rgba(148,163,184,0.28)',
            }}
          >
            <span
              className={`block h-6 w-6 rounded-full bg-white shadow transition-transform ${
                item.enabled ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        )}
        {onDelete && (
          <button
            type="button"
            onClick={() => onDelete(item.id)}
            aria-label="Supprimer"
            className="min-h-[36px] min-w-[36px] rounded-xl flex items-center justify-center text-rose-400 hover:bg-rose-500/10 cursor-pointer"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
}

export function NoteRow({
  note,
  onDelete,
}: {
  note: NoteItem;
  onDelete?: (id: string) => void;
}) {
  return (
    <div className="orbis-surface-2 rounded-2xl p-3.5 flex items-start gap-3">
      <div
        className="h-9 w-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5"
        style={{ background: 'var(--accent-soft)', color: 'var(--accent-text)' }}
      >
        <StickyNote className="h-4 w-4" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-sm leading-relaxed" style={{ color: 'var(--text-primary)' }}>
          {note.text}
        </p>
        <p className="text-[11px] mt-1 tabular-nums" style={{ color: 'var(--text-muted)' }}>
          {formatMessageDate(note.createdAt)}
        </p>
      </div>
      {onDelete && (
        <button
          type="button"
          onClick={() => onDelete(note.id)}
          aria-label="Supprimer la note"
          className="min-h-[36px] min-w-[36px] rounded-xl flex items-center justify-center text-rose-400 hover:bg-rose-500/10 cursor-pointer shrink-0"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}

export function SourcesList({ sources }: { sources: SearchSource[] }) {
  if (sources.length === 0) return null;
  return (
    <div className="mt-3 space-y-1.5">
      <p className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
        Sources web
      </p>
      {sources.map((src) => {
        const href = getSafeExternalUrl(src.url);
        if (!href) return null;
        return (
          <a
            key={href}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="orbis-surface-2 rounded-xl px-3 py-2 flex items-center gap-2 text-xs hover:opacity-85 transition-opacity"
            style={{ color: 'var(--accent-text)' }}
          >
            <Globe className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate flex-1">{src.title || href}</span>
            <ExternalLink className="h-3 w-3 shrink-0" />
          </a>
        );
      })}
    </div>
  );
}
