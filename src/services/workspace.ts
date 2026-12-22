import type {
  CalendarEventItem,
  ContactItem,
  DriveFileItem,
  MessageItem,
} from '../types/orbis';
import { encodeBase64UrlUtf8 } from '../utils/format';

export class WorkspaceAuthError extends Error {
  constructor(message = 'Session Google expirée. Veuillez vous reconnecter.') {
    super(message);
    this.name = 'WorkspaceAuthError';
  }
}

async function wsFetch<T>(token: string, url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(init?.headers ?? {}),
    },
  });

  if (res.status === 401) {
    throw new WorkspaceAuthError();
  }

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(errText || `Erreur Google API (${res.status})`);
  }

  return res.json() as Promise<T>;
}

export async function fetchCalendarEvents(
  token: string,
  timeMinIso: string,
  timeMaxIso: string
): Promise<CalendarEventItem[]> {
  const params = new URLSearchParams({
    timeMin: timeMinIso,
    timeMax: timeMaxIso,
    singleEvents: 'true',
    orderBy: 'startTime',
    maxResults: '25',
  });

  const data = await wsFetch<{
    items?: Array<{
      id: string;
      summary?: string;
      location?: string;
      htmlLink?: string;
      start?: { dateTime?: string; date?: string };
      end?: { dateTime?: string; date?: string };
    }>;
  }>(token, `https://www.googleapis.com/calendar/v3/calendars/primary/events?${params.toString()}`);

  return (data.items ?? []).map((item) => {
    const isAllDay = Boolean(item.start?.date && !item.start?.dateTime);
    return {
      id: item.id,
      summary: item.summary?.trim() || 'Événement sans titre',
      start: item.start?.dateTime || item.start?.date || '',
      end: item.end?.dateTime || item.end?.date || '',
      location: item.location,
      htmlLink: item.htmlLink,
      isAllDay,
    };
  });
}

export async function createCalendarEvent(
  token: string,
  input: { summary: string; date: string; startTime: string; durationMinutes: number }
): Promise<CalendarEventItem> {
  const [hourStr, minStr] = input.startTime.split(':');
  const [year, month, day] = input.date.split('-').map(Number);
  const startDate = new Date(year, month - 1, day, Number(hourStr || 15), Number(minStr || 0), 0);
  const endDate = new Date(startDate.getTime() + Math.max(15, input.durationMinutes) * 60000);
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Paris';

  const created = await wsFetch<{
    id: string;
    summary?: string;
    htmlLink?: string;
    start?: { dateTime?: string };
    end?: { dateTime?: string };
  }>(token, 'https://www.googleapis.com/calendar/v3/calendars/primary/events', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      summary: input.summary,
      start: { dateTime: startDate.toISOString(), timeZone },
      end: { dateTime: endDate.toISOString(), timeZone },
    }),
  });

  return {
    id: created.id,
    summary: created.summary || input.summary,
    start: created.start?.dateTime || startDate.toISOString(),
    end: created.end?.dateTime || endDate.toISOString(),
    htmlLink: created.htmlLink,
    isAllDay: false,
  };
}

interface PeoplePerson {
  resourceName: string;
  names?: Array<{ displayName?: string }>;
  phoneNumbers?: Array<{ value?: string }>;
  emailAddresses?: Array<{ value?: string }>;
  photos?: Array<{ url?: string }>;
}

function mapPeople(list: PeoplePerson[] = []): ContactItem[] {
  return list
    .map((p) => ({
      resourceName: p.resourceName,
      displayName: p.names?.[0]?.displayName?.trim() || p.emailAddresses?.[0]?.value || 'Contact sans nom',
      phoneNumbers: (p.phoneNumbers ?? []).map((n) => n.value?.trim() || '').filter(Boolean),
      emails: (p.emailAddresses ?? []).map((e) => e.value?.trim() || '').filter(Boolean),
      photoUrl: p.photos?.[0]?.url,
    }))
    .filter((c) => c.displayName || c.phoneNumbers.length > 0 || c.emails.length > 0);
}

export async function fetchContacts(token: string, pageSize = 40): Promise<ContactItem[]> {
  const params = new URLSearchParams({
    personFields: 'names,phoneNumbers,emailAddresses,photos',
    pageSize: String(pageSize),
    sortOrder: 'FIRST_NAME_ASCENDING',
  });
  const data = await wsFetch<{ connections?: PeoplePerson[] }>(
    token,
    `https://people.googleapis.com/v1/people/me/connections?${params.toString()}`
  );
  return mapPeople(data.connections);
}

export async function searchContacts(token: string, query: string): Promise<ContactItem[]> {
  const cleaned = query.trim();
  if (!cleaned) return fetchContacts(token, 20);

  const params = new URLSearchParams({
    query: cleaned,
    readMask: 'names,phoneNumbers,emailAddresses,photos',
    pageSize: '10',
  });
  const searchData = await wsFetch<{ results?: Array<{ person: PeoplePerson }> }>(
    token,
    `https://people.googleapis.com/v1/people:searchContacts?${params.toString()}`
  );

  const direct = mapPeople((searchData.results ?? []).map((r) => r.person));
  if (direct.length > 0) return direct;

  // Fallback client filter across connections for partial accents/nicknames (e.g., "Maman")
  const all = await fetchContacts(token, 100);
  const needle = normalizeForMatch(cleaned);
  return all.filter(
    (c) =>
      normalizeForMatch(c.displayName).includes(needle) ||
      c.emails.some((e) => normalizeForMatch(e).includes(needle))
  );
}

function normalizeForMatch(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export async function searchDriveFiles(token: string, query = ''): Promise<DriveFileItem[]> {
  const cleaned = query.trim().replace(/'/g, "\\'");
  const q = cleaned
    ? `trashed = false and name contains '${cleaned}'`
    : 'trashed = false';
  const params = new URLSearchParams({
    q,
    pageSize: '15',
    orderBy: 'modifiedTime desc',
    fields: 'files(id,name,mimeType,modifiedTime,webViewLink,iconLink,size)',
  });
  const data = await wsFetch<{ files?: DriveFileItem[] }>(
    token,
    `https://www.googleapis.com/drive/v3/files?${params.toString()}`
  );
  return data.files ?? [];
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&#(\d+);/g, (_m, dec) => String.fromCharCode(Number(dec)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_m, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

export async function fetchRecentMessages(
  token: string,
  maxResults = 8,
  query = ''
): Promise<MessageItem[]> {
  const params = new URLSearchParams({
    maxResults: String(maxResults),
  });
  if (query.trim()) {
    params.set('q', query.trim());
  }

  const list = await wsFetch<{ messages?: Array<{ id: string; threadId?: string }> }>(
    token,
    `https://gmail.googleapis.com/gmail/v1/users/me/messages?${params.toString()}`
  );

  const ids = list.messages ?? [];
  if (ids.length === 0) return [];

  const details = await Promise.all(
    ids.map((m) =>
      wsFetch<{
        id: string;
        threadId?: string;
        snippet?: string;
        labelIds?: string[];
        payload?: { headers?: Array<{ name: string; value: string }> };
      }>(
        token,
        `https://gmail.googleapis.com/gmail/v1/users/me/messages/${m.id}?format=metadata&metadataHeaders=From&metadataHeaders=Subject&metadataHeaders=Date`
      ).catch(() => null)
    )
  );

  return details
    .filter((d): d is NonNullable<typeof d> => d !== null)
    .map((d) => {
      const headers = d.payload?.headers ?? [];
      const getHeader = (name: string) =>
        headers.find((h) => h.name.toLowerCase() === name.toLowerCase())?.value ?? '';
      return {
        id: d.id,
        threadId: d.threadId,
        from: getHeader('From').replace(/<.*?>/g, '').replace(/"/g, '').trim() || getHeader('From'),
        subject: getHeader('Subject').trim() || '(Sans objet)',
        snippet: decodeHtmlEntities(d.snippet || ''),
        date: getHeader('Date'),
        unread: Boolean(d.labelIds?.includes('UNREAD')),
      };
    });
}

export async function sendGmailMessage(
  token: string,
  input: { to: string; subject: string; body: string }
): Promise<{ id: string }> {
  const encodedSubject = `=?UTF-8?B?${btoa(unescape(encodeURIComponent(input.subject)))}?=`;
  const mime = [
    `To: ${input.to}`,
    `Subject: ${encodedSubject}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset="UTF-8"',
    'Content-Transfer-Encoding: 8bit',
    '',
    input.body,
  ].join('\r\n');

  const raw = encodeBase64UrlUtf8(mime);

  return wsFetch<{ id: string }>(token, 'https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ raw }),
  });
}
