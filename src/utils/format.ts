export function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getDayBoundsIso(scope: 'today' | 'tomorrow' | 'week'): {
  timeMin: string;
  timeMax: string;
  label: string;
} {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  if (scope === 'tomorrow') {
    start.setDate(start.getDate() + 1);
    const end = new Date(start);
    end.setHours(23, 59, 59, 999);
    return { timeMin: start.toISOString(), timeMax: end.toISOString(), label: 'demain' };
  }
  if (scope === 'week') {
    const end = new Date(start);
    end.setDate(end.getDate() + 7);
    end.setHours(23, 59, 59, 999);
    return { timeMin: start.toISOString(), timeMax: end.toISOString(), label: 'cette semaine' };
  }
  const end = new Date(start);
  end.setHours(23, 59, 59, 999);
  return { timeMin: start.toISOString(), timeMax: end.toISOString(), label: "aujourd'hui" };
}

export function formatEventTime(start: string, end: string, isAllDay: boolean): string {
  if (isAllDay) return 'Toute la journée';
  if (!start) return '';
  const s = new Date(start);
  if (Number.isNaN(s.getTime())) return start;
  const fmt = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' });
  if (!end) return fmt.format(s);
  const e = new Date(end);
  if (Number.isNaN(e.getTime())) return fmt.format(s);
  return `${fmt.format(s)} – ${fmt.format(e)}`;
}

export function formatEventDay(start: string): string {
  if (!start) return '';
  const d = new Date(start);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('fr-FR', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  }).format(d);
}

export function formatFullDateFr(date = new Date()): string {
  const formatted = new Intl.DateTimeFormat('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(date);
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

export function formatClockFr(date = new Date()): string {
  return new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' }).format(date);
}

export function formatMessageDate(rawDate: string): string {
  if (!rawDate) return '';
  const d = new Date(rawDate);
  if (Number.isNaN(d.getTime())) return rawDate.slice(0, 16);
  const now = new Date();
  const sameDay =
    d.getDate() === now.getDate() &&
    d.getMonth() === now.getMonth() &&
    d.getFullYear() === now.getFullYear();
  if (sameDay) {
    return new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' }).format(d);
  }
  return new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' }).format(d);
}

export function formatDistance(meters?: number): string {
  if (meters === undefined || !Number.isFinite(meters)) return '';
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(1).replace('.', ',')} km`;
}

export function formatDriveMimeLabel(mimeType: string): string {
  if (mimeType.includes('document')) return 'Google Docs';
  if (mimeType.includes('spreadsheet')) return 'Google Sheets';
  if (mimeType.includes('presentation')) return 'Google Slides';
  if (mimeType.includes('folder')) return 'Dossier';
  if (mimeType.includes('pdf')) return 'PDF';
  if (mimeType.startsWith('image/')) return 'Image';
  if (mimeType.startsWith('video/')) return 'Vidéo';
  if (mimeType.startsWith('audio/')) return 'Audio';
  return 'Fichier';
}

export function formatFileSize(bytesStr?: string): string {
  const bytes = Number(bytesStr);
  if (!Number.isFinite(bytes) || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} o`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} Ko`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} Mo`;
}

export function encodeBase64UrlUtf8(str: string): string {
  const utf8Bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < utf8Bytes.length; i += 1) {
    binary += String.fromCharCode(utf8Bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function getSafeExternalUrl(raw?: string): string | null {
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.href;
    }
    return null;
  } catch {
    return null;
  }
}

export function normalizeWakeTranscript(text: string): {
  hasWakeWord: boolean;
  remainder: string;
} {
  const lower = text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();

  // Tolerate common French ASR variations of "ORBIS"
  const wakeRegex = /(?:^|[\s,.;:!?])(orbis|orbite|orbi|or\s+bis|horbis|orbys)(?:$|[\s,.;:!?])/i;
  const match = wakeRegex.exec(lower);
  if (!match) {
    return { hasWakeWord: false, remainder: text.trim() };
  }

  const endIdx = match.index + match[0].length;
  const remainder = text.slice(endIdx).replace(/^[\s,.;:!?]+/, '').trim();
  return { hasWakeWord: true, remainder };
}
