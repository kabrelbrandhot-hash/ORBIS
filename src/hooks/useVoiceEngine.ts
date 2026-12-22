import { useCallback, useEffect, useRef, useState } from 'react';
import type { VoiceGender, VoiceMode } from '../types/orbis';
import { normalizeWakeTranscript } from '../utils/format';

export function buildWakeGreeting(userName: string): string {
  const name = userName.trim() || 'ST';
  return `Salut ${name}, je suis prêt, que puis-je faire pour toi ?`;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: { transcript: string };
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

function pickFrenchVoice(gender: VoiceGender): SpeechSynthesisVoice | undefined {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return undefined;
  const voices = window.speechSynthesis.getVoices();
  const frVoices = voices.filter((v) => v.lang.toLowerCase().startsWith('fr'));
  if (frVoices.length === 0) return undefined;

  const maleRegex = /thomas|henri|paul|nicolas|antoine|claude|mathieu|jean|alain|male|homme|google français/i;
  const femaleRegex = /amelie|amélie|audrey|denise|hortense|julie|marie|aurelie|aurélie|claire|celine|céline|virginie|female|femme/i;

  if (gender === 'female') {
    return frVoices.find((v) => femaleRegex.test(v.name)) || frVoices[0];
  }
  return frVoices.find((v) => maleRegex.test(v.name)) || frVoices[0];
}

export function playChime(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.18);
    gain.gain.setValueAtTime(0.001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.18, ctx.currentTime + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.55);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.58);
    window.setTimeout(() => ctx.close().catch(() => {}), 700);
  } catch {
    // ignore Web Audio restriction
  }
}

interface UseVoiceEngineOptions {
  onWakeOnly: () => void;
  onCommand: (commandText: string) => Promise<void> | void;
  onInterimText?: (text: string) => void;
  voiceOutputEnabled: boolean;
  voiceGender: VoiceGender;
  wakeWordEnabled: boolean;
}

export function useVoiceEngine({
  onWakeOnly,
  onCommand,
  onInterimText,
  voiceOutputEnabled,
  voiceGender,
  wakeWordEnabled,
}: UseVoiceEngineOptions) {
  const [mode, setMode] = useState<VoiceMode>('standby');
  const [isAwake, setIsAwake] = useState(!wakeWordEnabled);
  const [isMicActive, setIsMicActive] = useState(false);
  const [liveTranscript, setLiveTranscript] = useState('');
  const [audioLevel, setAudioLevel] = useState(0);
  const [micError, setMicError] = useState<string | null>(null);
  const [speechSupported] = useState(() => Boolean(getSpeechRecognitionCtor()));

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const isAwakeRef = useRef(!wakeWordEnabled);
  const isMicDesiredRef = useRef(false);
  const isSpeakingRef = useRef(false);
  const isProcessingRef = useRef(false);
  const restartTimerRef = useRef<number | null>(null);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const rafRef = useRef<number | null>(null);
  const speakingPulseRef = useRef<number | null>(null);

  const onWakeOnlyRef = useRef(onWakeOnly);
  const onCommandRef = useRef(onCommand);
  const onInterimRef = useRef(onInterimText);
  const voiceEnabledRef = useRef(voiceOutputEnabled);
  const voiceGenderRef = useRef(voiceGender);
  const wakeWordEnabledRef = useRef(wakeWordEnabled);

  useEffect(() => {
    onWakeOnlyRef.current = onWakeOnly;
    onCommandRef.current = onCommand;
    onInterimRef.current = onInterimText;
    voiceEnabledRef.current = voiceOutputEnabled;
    voiceGenderRef.current = voiceGender;
    wakeWordEnabledRef.current = wakeWordEnabled;
    if (!wakeWordEnabled) {
      isAwakeRef.current = true;
      setIsAwake(true);
    }
  }, [onWakeOnly, onCommand, onInterimText, voiceOutputEnabled, voiceGender, wakeWordEnabled]);

  useEffect(() => {
    isAwakeRef.current = isAwake;
  }, [isAwake]);

  const stopAudioMeter = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    analyserRef.current = null;
    if (!isSpeakingRef.current) setAudioLevel(0);
  }, []);

  const startAudioMeter = useCallback(async () => {
    if (analyserRef.current || !navigator.mediaDevices?.getUserMedia) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      audioCtxRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 128;
      analyser.smoothingTimeConstant = 0.72;
      source.connect(analyser);
      analyserRef.current = analyser;

      const buffer = new Uint8Array(analyser.frequencyBinCount);
      const tick = () => {
        if (!analyserRef.current) return;
        if (!isSpeakingRef.current) {
          analyserRef.current.getByteFrequencyData(buffer);
          let sum = 0;
          for (let i = 0; i < buffer.length; i += 1) sum += buffer[i];
          const avg = sum / buffer.length;
          setAudioLevel(Math.min(1, Math.max(0, (avg - 8) / 90)));
        }
        rafRef.current = requestAnimationFrame(tick);
      };
      rafRef.current = requestAnimationFrame(tick);
    } catch {
      // SpeechRecognition may still run without separate meter
    }
  }, []);

  const startRecognitionSession = useCallback(() => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor || !isMicDesiredRef.current || isSpeakingRef.current) return;

    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }

    const rec = new Ctor();
    rec.lang = 'fr-FR';
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 1;

    rec.onresult = (event) => {
      let interim = '';
      let finalChunk = '';
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const res = event.results[i];
        const txt = res[0]?.transcript || '';
        if (res.isFinal) finalChunk += txt + ' ';
        else interim += txt;
      }

      if (interim) {
        setLiveTranscript(interim.trim());
        onInterimRef.current?.(interim.trim());
      }

      const trimmedFinal = finalChunk.trim();
      if (!trimmedFinal || isProcessingRef.current || isSpeakingRef.current) return;

      const { hasWakeWord, remainder } = normalizeWakeTranscript(trimmedFinal);

      if (wakeWordEnabledRef.current && !isAwakeRef.current) {
        if (!hasWakeWord) {
          setLiveTranscript('');
          return;
        }
        isAwakeRef.current = true;
        setIsAwake(true);
        setLiveTranscript('');

        if (!remainder) {
          onWakeOnlyRef.current();
          return;
        }

        isProcessingRef.current = true;
        setMode('thinking');
        Promise.resolve(onCommandRef.current(remainder)).finally(() => {
          isProcessingRef.current = false;
        });
        return;
      }

      const commandText = hasWakeWord ? remainder : trimmedFinal;
      if (!commandText) {
        onWakeOnlyRef.current();
        return;
      }
      setLiveTranscript(commandText);
      isProcessingRef.current = true;
      setMode('thinking');
      Promise.resolve(onCommandRef.current(commandText)).finally(() => {
        isProcessingRef.current = false;
      });
    };

    rec.onerror = (ev) => {
      const code = ev?.error || '';
      if (code === 'not-allowed' || code === 'service-not-allowed') {
        setMicError('Accès au microphone refusé. Autorisez le micro dans votre navigateur.');
        isMicDesiredRef.current = false;
        setIsMicActive(false);
        setMode('standby');
        stopAudioMeter();
      } else if (code === 'audio-capture') {
        setMicError('Aucun microphone détecté sur cet appareil.');
        isMicDesiredRef.current = false;
        setIsMicActive(false);
        setMode('standby');
        stopAudioMeter();
      }
    };

    rec.onend = () => {
      recognitionRef.current = null;
      if (isMicDesiredRef.current && !isSpeakingRef.current) {
        if (restartTimerRef.current) window.clearTimeout(restartTimerRef.current);
        restartTimerRef.current = window.setTimeout(() => {
          startRecognitionSession();
        }, 250);
      }
    };

    recognitionRef.current = rec;
    try {
      rec.start();
      setIsMicActive(true);
      setMode(isAwakeRef.current ? 'listening' : 'standby');
    } catch {
      // ignore duplicate start
    }
  }, [stopAudioMeter]);

  const stopSpeechOutput = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    if (speakingPulseRef.current !== null) {
      window.clearInterval(speakingPulseRef.current);
      speakingPulseRef.current = null;
    }
    isSpeakingRef.current = false;
    setAudioLevel(0);
  }, []);

  const speak = useCallback(
    (text: string): Promise<void> => {
      stopSpeechOutput();
      if (!voiceEnabledRef.current || typeof window === 'undefined' || !('speechSynthesis' in window)) {
        setMode(isMicDesiredRef.current && isAwakeRef.current ? 'listening' : 'standby');
        return Promise.resolve();
      }

      return new Promise((resolve) => {
        isSpeakingRef.current = true;
        setMode('speaking');

        if (recognitionRef.current) {
          try {
            recognitionRef.current.abort();
          } catch {
            // ignore
          }
          recognitionRef.current = null;
        }

        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = 'fr-FR';
        utterance.rate = 1.02;
        utterance.pitch = voiceGenderRef.current === 'female' ? 1.12 : 0.92;

        const chosen = pickFrenchVoice(voiceGenderRef.current);
        if (chosen) utterance.voice = chosen;

        let tick = 0;
        speakingPulseRef.current = window.setInterval(() => {
          tick += 1;
          setAudioLevel(0.32 + Math.abs(Math.sin(tick * 0.65)) * 0.52);
        }, 75);

        const done = () => {
          if (speakingPulseRef.current !== null) {
            window.clearInterval(speakingPulseRef.current);
            speakingPulseRef.current = null;
          }
          isSpeakingRef.current = false;
          setAudioLevel(0);
          setMode(isMicDesiredRef.current && isAwakeRef.current ? 'listening' : 'standby');
          if (isMicDesiredRef.current) {
            window.setTimeout(() => startRecognitionSession(), 200);
          }
          resolve();
        };

        utterance.onend = done;
        utterance.onerror = done;
        window.speechSynthesis.speak(utterance);
      });
    },
    [startRecognitionSession, stopSpeechOutput]
  );

  const startMic = useCallback(async () => {
    setMicError(null);
    if (!getSpeechRecognitionCtor()) {
      setMicError("La dictée vocale n'est pas prise en charge par ce navigateur. Utilisez la saisie texte.");
      return;
    }
    if (!wakeWordEnabledRef.current) {
      isAwakeRef.current = true;
      setIsAwake(true);
    }
    isMicDesiredRef.current = true;
    await startAudioMeter();
    startRecognitionSession();
  }, [startAudioMeter, startRecognitionSession]);

  const stopMic = useCallback(() => {
    isMicDesiredRef.current = false;
    if (restartTimerRef.current) {
      window.clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
    stopAudioMeter();
    setIsMicActive(false);
    setLiveTranscript('');
    if (!isSpeakingRef.current) setMode('standby');
  }, [stopAudioMeter]);

  const triggerStandby = useCallback(() => {
    stopSpeechOutput();
    isAwakeRef.current = !wakeWordEnabledRef.current;
    setIsAwake(!wakeWordEnabledRef.current);
    setLiveTranscript('');
    setMode('standby');
  }, [stopSpeechOutput]);

  const wakeUp = useCallback(() => {
    isAwakeRef.current = true;
    setIsAwake(true);
  }, []);

  useEffect(() => {
    return () => {
      isMicDesiredRef.current = false;
      if (restartTimerRef.current) window.clearTimeout(restartTimerRef.current);
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // ignore
        }
      }
      stopSpeechOutput();
      stopAudioMeter();
    };
  }, [stopAudioMeter, stopSpeechOutput]);

  return {
    mode,
    setMode,
    isAwake,
    isMicActive,
    liveTranscript,
    setLiveTranscript,
    audioLevel,
    micError,
    setMicError,
    speechSupported,
    startMic,
    stopMic,
    speak,
    stopSpeechOutput,
    wakeUp,
    triggerStandby,
  };
}
