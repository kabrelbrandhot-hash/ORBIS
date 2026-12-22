import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProd = process.env.NODE_ENV === 'production';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const INTENT_SCHEMA = {
  type: 'object',
  properties: {
    intent: {
      type: 'string',
      enum: [
        'calendar_list',
        'calendar_create',
        'contact_call',
        'contact_phone',
        'drive_search',
        'drive_recent',
        'maps_search',
        'maps_directions',
        'messages_list',
        'message_send',
        'theme_change',
        'reminder_create',
        'alarm_create',
        'weather_query',
        'note_create',
        'note_list',
        'web_search',
        'general_reply',
      ],
      description: 'The exact action intent requested by the user in French.',
    },
    reply: {
      type: 'string',
      description: 'Short, warm French spoken reply addressed to the user (tutoiement). Max 2 sentences.',
    },
    calendarScope: {
      type: 'string',
      enum: ['today', 'tomorrow', 'week'],
    },
    eventTitle: { type: 'string' },
    eventDate: { type: 'string', description: 'YYYY-MM-DD' },
    eventStartTime: { type: 'string', description: 'HH:mm' },
    eventDurationMinutes: { type: 'number' },
    contactQuery: { type: 'string' },
    driveQuery: { type: 'string' },
    mapsQuery: { type: 'string' },
    destinationQuery: { type: 'string' },
    messageQuery: { type: 'string' },
    recipientQuery: { type: 'string' },
    messageSubject: { type: 'string' },
    messageBody: { type: 'string' },
    themeTarget: {
      type: 'string',
      enum: ['jarvis', 'light', 'dark'],
    },
    reminderText: { type: 'string' },
    reminderTime: { type: 'string', description: 'HH:mm' },
    reminderDate: { type: 'string', description: 'YYYY-MM-DD' },
    weatherCity: { type: 'string' },
    weatherDay: {
      type: 'string',
      enum: ['today', 'tomorrow'],
    },
    noteText: { type: 'string' },
    searchQuery: { type: 'string' },
  },
  required: ['intent', 'reply'],
};

function sanitizeStr(val: unknown, maxLen = 500): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function haversineMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

function wmoCodeToFrench(code: number): string {
  if (code === 0) return 'Ciel dégagé';
  if (code === 1) return 'Majoritairement dégagé';
  if (code === 2) return 'Partiellement nuageux';
  if (code === 3) return 'Couvert';
  if (code === 45 || code === 48) return 'Brouillard';
  if (code >= 51 && code <= 57) return 'Bruine légère';
  if (code >= 61 && code <= 65) return 'Pluie';
  if (code === 66 || code === 67) return 'Pluie verglaçante';
  if (code >= 71 && code <= 77) return 'Neige';
  if (code >= 80 && code <= 82) return 'Averses';
  if (code === 85 || code === 86) return 'Averses de neige';
  if (code >= 95) return 'Orage';
  return 'Conditions variables';
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'ORBIS' });
  });

  app.post('/api/orbis/interpret', async (req, res) => {
    try {
      const command = sanitizeStr(req.body?.command, 800);
      const userName = sanitizeStr(req.body?.userName, 40) || 'ST';
      const localDate = sanitizeStr(req.body?.localDate, 32) || new Date().toISOString().slice(0, 10);
      const localTime = sanitizeStr(req.body?.localTime, 16) || '12:00';
      const timezone = sanitizeStr(req.body?.timezone, 64) || 'Europe/Paris';

      if (!command) {
        res.status(400).json({ error: 'Commande vocale vide.' });
        return;
      }

      if (!process.env.GEMINI_API_KEY) {
        res.status(503).json({
          error: "La clé Gemini n'est pas configurée côté serveur. Vérifiez Settings > Secrets.",
        });
        return;
      }

      const systemInstruction = `Tu es ORBIS, un assistant vocal mobile personnel style Jarvis en français. Tu tutoies l'utilisateur et l'appelles "${userName}".
Date locale actuelle : ${localDate}. Heure locale : ${localTime}. Fuseau horaire : ${timezone}.
Analyse la commande de ${userName} et renvoie exactement l'intention JSON correspondante :

1. Agenda Google :
- "j'ai quoi demain ?", "mes rendez-vous de demain" -> calendar_list, calendarScope: "tomorrow"
- "j'ai quoi aujourd'hui ?", "mon agenda" -> calendar_list, calendarScope: "today"
- "ma semaine" -> calendar_list, calendarScope: "week"
- "ajoute un rendez-vous à 15h", "mets dentiste demain à 10h30" -> calendar_create (eventTitle, eventDate YYYY-MM-DD, eventStartTime HH:mm, eventDurationMinutes défaut 60)

2. Contacts Google :
- "appelle Maman", "téléphone à Paul" -> contact_call, contactQuery
- "c'est quoi le numéro de Paul ?" -> contact_phone, contactQuery

3. Drive Google :
- "montre mes derniers fichiers", "derniers fichiers drive" -> drive_recent
- "trouve mon fichier budget", "cherche facture dans Drive" -> drive_search, driveQuery (mot-clé principal)

4. Maps Google :
- "guide-moi à l'aéroport", "navigation vers...", "itinéraire vers..." -> maps_directions, destinationQuery
- "où est la pharmacie la plus proche ?" -> maps_search, mapsQuery

5. Messages Google (Gmail) :
- "lis mes messages", "mes derniers emails" -> messages_list
- "envoie un message à Paul : je viens à 15h" -> message_send, recipientQuery, messageSubject (court), messageBody

6. Thèmes :
- "mets le thème clair", "mode clair", "thème blanc" -> theme_change, themeTarget: "light"
- "mets le thème jarvis", "thème bleu violet", "thème par défaut" -> theme_change, themeTarget: "jarvis"
- "mets le thème sombre simple", "mode sombre", "thème noir gris" -> theme_change, themeTarget: "dark"

7. Rappels et alarmes :
- "rappelle-moi à 8h de boire de l'eau" -> reminder_create, reminderText, reminderTime (HH:mm), reminderDate (YYYY-MM-DD)
- "réveille-moi à 6h", "mets une alarme à 7h30" -> alarm_create, reminderText (défaut "Alarme"), reminderTime (HH:mm), reminderDate (YYYY-MM-DD)

8. Météo :
- "il fait quel temps à Bangui demain ?", "météo Paris" -> weather_query, weatherCity (ex: "Bangui"), weatherDay ("today" ou "tomorrow")

9. Notes :
- "note : acheter du riz", "enregistre une note..." -> note_create, noteText
- "lis mes notes", "montre mes notes" -> note_list

10. Recherche sur internet :
- "cherche sur internet...", "qui est...", "actualités...", "recherche..." -> web_search, searchQuery

Sinon -> general_reply avec une réponse vocale naturelle, brève et utile (1 à 2 phrases max, en français).`;

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: command,
        system_instruction: systemInstruction,
        generation_config: {
          thinking_level: 'minimal',
        },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: INTENT_SCHEMA,
        },
        store: false,
      });

      const raw = interaction.output_text?.trim();
      if (!raw) {
        res.status(502).json({ error: "ORBIS n'a pas pu interpréter cette commande." });
        return;
      }

      res.json(JSON.parse(raw));
    } catch (error) {
      const errMsg = error instanceof Error ? error.message : 'Erreur serveur';
      console.error('ORBIS interpret error:', errMsg);
      res.status(500).json({ error: "Impossible d'analyser la commande pour le moment." });
    }
  });

  // Live Google Search Grounding for #12 "cherche sur internet..."
  app.post('/api/orbis/search', async (req, res) => {
    try {
      const query = sanitizeStr(req.body?.query, 400);
      const userName = sanitizeStr(req.body?.userName, 40) || 'ST';
      if (!query) {
        res.status(400).json({ error: 'Recherche vide.' });
        return;
      }
      if (!process.env.GEMINI_API_KEY) {
        res.status(503).json({
          error: "La clé Gemini n'est pas configurée côté serveur.",
        });
        return;
      }

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: `Réponds simplement et brièvement en français (2 à 3 phrases max, adaptées à la lecture vocale pour ${userName}) à cette recherche : ${query}`,
        tools: [{ type: 'google_search' }],
        store: false,
      });

      const sources: Array<{ url: string; title?: string }> = [];
      const seen = new Set<string>();
      for (const step of interaction.steps ?? []) {
        if (step.type === 'model_output') {
          for (const block of step.content ?? []) {
            if (block.type === 'text') {
              for (const ann of block.annotations ?? []) {
                if (ann.type === 'url_citation' && ann.url && !seen.has(ann.url)) {
                  seen.add(ann.url);
                  sources.push({ url: ann.url, title: ann.title });
                }
              }
            }
          }
        }
      }

      res.json({
        answer: interaction.output_text?.trim() || "Je n'ai pas trouvé de réponse précise.",
        sources: sources.slice(0, 4),
      });
    } catch (error) {
      const errMsg = error instanceof Error ? error.message : 'Erreur recherche';
      console.error('ORBIS search error:', errMsg);
      res.status(500).json({ error: 'Impossible de faire cette recherche web pour le moment.' });
    }
  });

  // Live Weather API (Open-Meteo, free & no API key required) for #10
  app.post('/api/weather', async (req, res) => {
    try {
      const city = sanitizeStr(req.body?.city, 100);
      const day = req.body?.day === 'tomorrow' ? 'tomorrow' : 'today';
      const latIn = typeof req.body?.lat === 'number' && Number.isFinite(req.body.lat) ? req.body.lat : null;
      const lonIn = typeof req.body?.lon === 'number' && Number.isFinite(req.body.lon) ? req.body.lon : null;

      let lat = latIn;
      let lon = lonIn;
      let resolvedCity = city || 'Votre position';
      let country = '';

      if (city || lat === null || lon === null) {
        const lookupName = city || 'Paris';
        const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(lookupName)}&count=1&language=fr&format=json`;
        const geoRes = await fetch(geoUrl);
        if (!geoRes.ok) {
          res.status(502).json({ error: 'Service météo indisponible.' });
          return;
        }
        const geoData = (await geoRes.json()) as {
          results?: Array<{ name: string; country?: string; latitude: number; longitude: number }>;
        };
        const first = geoData.results?.[0];
        if (!first) {
          res.status(404).json({ error: `Ville introuvable : « ${lookupName} ».` });
          return;
        }
        lat = first.latitude;
        lon = first.longitude;
        resolvedCity = first.name;
        country = first.country || '';
      }

      const forecastUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto&forecast_days=2`;
      const wxRes = await fetch(forecastUrl);
      if (!wxRes.ok) {
        res.status(502).json({ error: 'Impossible de récupérer la météo.' });
        return;
      }

      const wx = (await wxRes.json()) as {
        current?: {
          temperature_2m?: number;
          relative_humidity_2m?: number;
          weather_code?: number;
          wind_speed_10m?: number;
        };
        daily?: {
          weather_code?: number[];
          temperature_2m_max?: number[];
          temperature_2m_min?: number[];
          precipitation_probability_max?: number[];
        };
      };

      const idx = day === 'tomorrow' ? 1 : 0;
      const code =
        day === 'tomorrow'
          ? (wx.daily?.weather_code?.[idx] ?? 0)
          : (wx.current?.weather_code ?? wx.daily?.weather_code?.[0] ?? 0);
      const tempMax = wx.daily?.temperature_2m_max?.[idx];
      const tempMin = wx.daily?.temperature_2m_min?.[idx];
      const currentTemp =
        day === 'tomorrow'
          ? Math.round(((tempMax ?? 0) + (tempMin ?? 0)) / 2)
          : Math.round(wx.current?.temperature_2m ?? tempMax ?? 0);

      res.json({
        city: resolvedCity,
        country,
        dayLabel: day === 'tomorrow' ? 'Demain' : "Aujourd'hui",
        temperature: currentTemp,
        tempMin: tempMin !== undefined ? Math.round(tempMin) : undefined,
        tempMax: tempMax !== undefined ? Math.round(tempMax) : undefined,
        humidity:
          day === 'today' && wx.current?.relative_humidity_2m !== undefined
            ? Math.round(wx.current.relative_humidity_2m)
            : undefined,
        windKmh:
          day === 'today' && wx.current?.wind_speed_10m !== undefined
            ? Math.round(wx.current.wind_speed_10m)
            : undefined,
        precipitationProb: wx.daily?.precipitation_probability_max?.[idx],
        description: wmoCodeToFrench(code),
      });
    } catch (error) {
      const errMsg = error instanceof Error ? error.message : 'Erreur météo';
      console.error('Weather error:', errMsg);
      res.status(500).json({ error: 'Impossible de charger la météo pour le moment.' });
    }
  });

  app.post('/api/places/nearby', async (req, res) => {
    try {
      const query = sanitizeStr(req.body?.query, 120) || 'pharmacie';
      const lat = typeof req.body?.lat === 'number' && Number.isFinite(req.body.lat) ? req.body.lat : null;
      const lon = typeof req.body?.lon === 'number' && Number.isFinite(req.body.lon) ? req.body.lon : null;

      const params = new URLSearchParams({
        q: query,
        format: 'jsonv2',
        limit: '5',
        addressdetails: '1',
      });

      if (lat !== null && lon !== null) {
        const delta = 0.06;
        params.set('viewbox', `${lon - delta},${lat + delta},${lon + delta},${lat - delta}`);
        params.set('bounded', '0');
      }

      const osmRes = await fetch(`https://nominatim.openstreetmap.org/search?${params.toString()}`, {
        headers: {
          'User-Agent': 'ORBIS-Voice-Assistant/1.0 (https://orbis.local)',
          'Accept-Language': 'fr',
        },
      });

      if (!osmRes.ok) {
        res.status(502).json({ error: 'Recherche de lieux indisponible.' });
        return;
      }

      const data = (await osmRes.json()) as Array<{
        place_id: number;
        display_name: string;
        name?: string;
        lat: string;
        lon: string;
      }>;

      const places = data.map((item) => {
        const pLat = Number(item.lat);
        const pLon = Number(item.lon);
        const distanceMeters =
          lat !== null && lon !== null ? haversineMeters(lat, lon, pLat, pLon) : undefined;
        const originParam = lat !== null && lon !== null ? `&origin=${lat},${lon}` : '';
        return {
          id: String(item.place_id),
          name: item.name?.trim() || item.display_name.split(',')[0].trim(),
          address: item.display_name,
          lat: pLat,
          lon: pLon,
          distanceMeters,
          mapsUrl: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${pLat},${pLon}`)}`,
          directionsUrl: `https://www.google.com/maps/dir/?api=1${originParam}&destination=${encodeURIComponent(`${pLat},${pLon}`)}&travelmode=driving`,
        };
      });

      places.sort((a, b) => (a.distanceMeters ?? Infinity) - (b.distanceMeters ?? Infinity));

      const searchUrl =
        lat !== null && lon !== null
          ? `https://www.google.com/maps/search/${encodeURIComponent(query)}/@${lat},${lon},15z`
          : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;

      const directionsUrl =
        places[0]?.directionsUrl ||
        `https://www.google.com/maps/dir/?api=1${lat !== null && lon !== null ? `&origin=${lat},${lon}` : ''}&destination=${encodeURIComponent(query)}&travelmode=driving`;

      res.json({ places, searchUrl, directionsUrl });
    } catch (error) {
      const errMsg = error instanceof Error ? error.message : 'Erreur réseau';
      console.error('Nearby places error:', errMsg);
      res.status(500).json({ error: 'Impossible de trouver les lieux proches.' });
    }
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distPath, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build missing');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ORBIS server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
