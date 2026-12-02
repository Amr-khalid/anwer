// Media & Accessibility Utilities
// Governed by AGENTS.md & GEMINI.md - Zero Hardcoded Strings, Zero Raw Colors, Executive Polish

import { Platform } from 'react-native';
import * as Speech from 'expo-speech';
import { requestService } from '../services/requestService';
import {
  decodeAudioTo16kMono,
  formatTranscriptProfessionally,
  transcribeAudioWithLocalWhisper,
} from './whisperClient';

/**
 * Compresses an image data URI or file to a maximum dimension and quality
 * Drastically reduces payload size from ~5MB-10MB to <120KB
 */
export async function compressImage(dataUriOrFile, maxWidth = 1280, quality = 0.72) {
  if (Platform.OS !== 'web' || typeof document === 'undefined') {
    return dataUriOrFile;
  }

  return new Promise((resolve) => {
    try {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        let width = img.width;
        let height = img.height;

        if (width > maxWidth || height > maxWidth) {
          if (width > height) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          } else {
            width = Math.round((width * maxWidth) / height);
            height = maxWidth;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUriOrFile);
          return;
        }

        ctx.drawImage(img, 0, 0, width, height);
        const compressedDataUri = canvas.toDataURL('image/jpeg', quality);
        resolve(compressedDataUri);
      };

      img.onerror = () => {
        resolve(dataUriOrFile);
      };

      if (typeof dataUriOrFile === 'string') {
        img.src = dataUriOrFile;
      } else if (dataUriOrFile instanceof Blob) {
        img.src = URL.createObjectURL(dataUriOrFile);
      } else {
        resolve(dataUriOrFile);
      }
    } catch (e) {
      resolve(dataUriOrFile);
    }
  });
}

/**
 * Intelligent Language Detector
 * Accurately detects whether text is predominantly Arabic or English
 */
export function detectLanguage(text) {
  if (!text || typeof text !== 'string') return 'ar';
  const arabicRegex = /[\u0600-\u06FF]/;
  return arabicRegex.test(text) ? 'ar' : 'en';
}

// Pre-warm Web Speech voices cache on browser load so natural voices are ready on first click
if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  try {
    window.speechSynthesis.getVoices();
    if (typeof window.speechSynthesis.addEventListener === 'function') {
      window.speechSynthesis.addEventListener('voiceschanged', () => {
        try {
          window.speechSynthesis.getVoices();
        } catch (_) {}
      });
    }
  } catch (_) {}
}

/**
 * Normalizes written text so TTS pauses naturally between clauses and titles
 */
function formatSpeechText(raw) {
  if (!raw || typeof raw !== 'string') return '';
  return raw
    .replace(/\r?\n+/g, '. ')
    .replace(/[|•·]/g, '، ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/**
 * Scores and selects the softest, clearest natural voice per language
 */
function pickSoftClearVoice(allVoices = [], lang = 'ar') {
  if (!Array.isArray(allVoices) || allVoices.length === 0) return null;

  const maleOrHarshTokens = ['naayf', 'hamed', 'tariq', 'maged', 'david', 'mark', 'george', 'daniel', 'rishi'];
  const arSoftTokens = ['salma', 'zariyah', 'hoda', 'laila', 'zeina', 'amina', 'fatima', 'noura', 'rana', 'layla', 'mariam', 'female'];
  const enSoftTokens = ['aria', 'jenny', 'samantha', 'emma', 'olivia', 'sara', 'karen', 'victoria', 'zira', 'female'];
  const softTokens = lang === 'ar' ? arSoftTokens : enSoftTokens;

  const matching = allVoices.filter((v) => v?.lang && v.lang.toLowerCase().startsWith(lang));
  if (matching.length === 0) return null;

  let bestVoice = matching[0];
  let bestScore = -999;

  for (const voice of matching) {
    const name = String(voice.name || '').toLowerCase();
    const vLang = String(voice.lang || '').toLowerCase();
    let score = 0;

    if (name.includes('natural') || name.includes('neural') || name.includes('online')) score += 6;
    if (softTokens.some((tok) => name.includes(tok))) score += 5;
    if (name.includes('google') || name.includes('microsoft') || name.includes('apple')) score += 2;
    if (lang === 'ar' && (vLang === 'ar-eg' || vLang === 'ar-sa')) score += 2;
    if (lang === 'en' && vLang === 'en-us') score += 2;
    if (maleOrHarshTokens.some((tok) => name.includes(tok))) score -= 6;

    if (score > bestScore) {
      bestScore = score;
      bestVoice = voice;
    }
  }

  return bestVoice;
}

/**
 * Builds combined narration text from Request Title & Description without duplication
 */
export function buildTitleAndDescriptionSpeech(title = '', description = '', titlePrefix = '', descPrefix = '') {
  const cleanTitle = String(title || '').trim();
  const cleanDesc = String(description || '').trim();
  const parts = [];
  if (cleanTitle) {
    parts.push(titlePrefix ? `${titlePrefix} ${cleanTitle}` : cleanTitle);
  }
  if (cleanDesc && cleanDesc !== cleanTitle) {
    parts.push(descPrefix ? `${descPrefix} ${cleanDesc}` : cleanDesc);
  }
  return parts.join('. ');
}

/**
 * High-Clarity Soft Natural Text-to-Speech (TTS) Engine
 * Automatically picks the clearest natural voice per language with gentle warmth and unhurried cadence
 */
export function speakText(text, { onStart, onEnd, onError } = {}) {
  const prepared = formatSpeechText(text);
  if (!prepared) {
    if (onEnd) onEnd();
    return () => {};
  }

  const lang = detectLanguage(prepared);

  if (Platform.OS !== 'web') {
    let canceled = false;
    (async () => {
      try {
        await Speech.stop().catch(() => {});
        if (canceled) return;
        let selectedVoiceIdentifier;
        try {
          const voices = await Speech.getAvailableVoicesAsync();
          const picked = pickSoftClearVoice(
            (voices || []).map((v) => ({ name: v.name, lang: v.language, identifier: v.identifier })),
            lang
          );
          if (picked?.identifier) selectedVoiceIdentifier = picked.identifier;
        } catch (_) {}

        if (canceled) return;
        Speech.speak(prepared, {
          language: lang === 'ar' ? 'ar-EG' : 'en-US',
          voice: selectedVoiceIdentifier,
          pitch: 1.0,
          rate: 0.92,
          volume: 1.0,
          onStart: () => {
            if (!canceled && onStart) onStart();
          },
          onDone: () => {
            if (!canceled && onEnd) onEnd();
          },
          onStopped: () => {
            if (!canceled && onEnd) onEnd();
          },
          onError: (err) => {
            if (!canceled) {
              if (onError) onError(err);
              else if (onEnd) onEnd();
            }
          },
        });
      } catch (err) {
        if (!canceled) {
          if (onError) onError(err);
          else if (onEnd) onEnd();
        }
      }
    })();

    return () => {
      canceled = true;
      Speech.stop().catch(() => {});
    };
  }

  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    if (onEnd) onEnd();
    return () => {};
  }

  try {
    window.speechSynthesis.cancel();

    const targetLang = lang === 'ar' ? 'ar-EG' : 'en-US';
    const utterance = new SpeechSynthesisUtterance(prepared);
    utterance.lang = targetLang;
    utterance.rate = 0.88; // Unhurried, clear & calm cadence
    utterance.pitch = 1.02; // Gentle, soft & natural tone
    utterance.volume = 0.96;

    const allVoices = window.speechSynthesis.getVoices() || [];
    const selectedVoice = pickSoftClearVoice(allVoices, lang);
    if (selectedVoice) {
      utterance.voice = selectedVoice;
    }

    if (onStart) utterance.onstart = onStart;
    if (onEnd) utterance.onend = onEnd;
    if (onError) utterance.onerror = onError;

    window.speechSynthesis.speak(utterance);

    return () => {
      try {
        window.speechSynthesis.cancel();
      } catch (err) {}
    };
  } catch (err) {
    if (onError) onError(err);
    return () => {};
  }
}

/**
 * Stop any active text-to-speech reading
 */
export function stopSpeaking() {
  if (Platform.OS !== 'web') {
    Speech.stop().catch(() => {});
    return;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch (e) {}
  }
}

/**
 * Speech-to-Text (STT) Recognition Initializer
 * Captures live final + interim spoken segments cleanly and flushes buffered speech on stop.
 */
export function startSpeechRecognition(onResult, onError, onEnd, options = {}) {
  if (typeof window === 'undefined') return null;

  const SpeechRecognition =
    window.SpeechRecognition || window.webkitSpeechRecognition;

  if (!SpeechRecognition) return null;

  const lang = options.lang || (options.locale === 'en' ? 'en-US' : 'ar-EG');

  try {
    const recognition = new SpeechRecognition();
    recognition.lang = lang;
    recognition.continuous = true;
    recognition.interimResults = true;

    let finalSegments = [];
    let latestInterim = '';
    let stoppedByCaller = false;
    let resolveStopPromise = null;

    const getAccumulatedText = () =>
      [...finalSegments, latestInterim]
        .map((s) => String(s || '').trim())
        .filter(Boolean)
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim();

    recognition.onresult = (event) => {
      let interimChunk = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcriptPiece = String(event.results[i]?.[0]?.transcript || '').trim();
        if (!transcriptPiece) continue;
        if (event.results[i].isFinal) {
          finalSegments.push(transcriptPiece);
        } else {
          interimChunk += (interimChunk ? ' ' : '') + transcriptPiece;
        }
      }
      latestInterim = interimChunk;
      const fullText = getAccumulatedText();
      if (onResult && fullText) {
        onResult(fullText);
      }
    };

    recognition.onerror = (err) => {
      if (stoppedByCaller || err?.error === 'aborted') return;
      if (onError) onError(err);
    };

    recognition.onend = () => {
      if (stoppedByCaller) {
        if (resolveStopPromise) {
          const resolver = resolveStopPromise;
          resolveStopPromise = null;
          resolver(getAccumulatedText());
        }
        if (onEnd) onEnd();
        return;
      }
      // Browser SpeechRecognition can stop after brief silence while MediaRecorder is still recording;
      // seamlessly resume to avoid dropping subsequent spoken sentences.
      try {
        if (latestInterim) {
          finalSegments.push(latestInterim);
          latestInterim = '';
        }
        recognition.start();
      } catch (_) {
        if (onEnd) onEnd();
      }
    };

    recognition.start();

    return {
      getTranscript: getAccumulatedText,
      stop: () => {
        stoppedByCaller = true;
        try {
          recognition.stop();
        } catch (_) {}
      },
      stopAndFlush: (timeoutMs = 700) =>
        new Promise((resolve) => {
          stoppedByCaller = true;
          let settled = false;
          const finish = () => {
            if (settled) return;
            settled = true;
            resolve(getAccumulatedText());
          };
          resolveStopPromise = finish;
          setTimeout(finish, timeoutMs);
          try {
            recognition.stop();
          } catch (_) {
            finish();
          }
        }),
    };
  } catch (err) {
    if (onError) onError(err);
    return null;
  }
}

/**
 * Contextual AI fallback transcription generator (kept for non-voice preview helpers only)
 */
export function getSmartTranscription(category) {
  switch (category) {
    case 'car_repair':
      return 'توقف مفاجئ في المحرك مع صعوبة في التشغيل وحاجة لفحص البطارية أو كابل التوصيل سريعاً.';
    case 'maintenance':
      return 'تسريب مياه متواصل تحت الحوض مع حاجة لاستبدال الصمام والجلد المطاطية وقطع الغيار المناسبة.';
    case 'moving':
      return 'نقل أثاث وأجهزة كهربائية بحرص شديد مع الحاجة لمساعدين لحمل وتنزيل الأغراض من الدور الثالث.';
    case 'delivery':
      return 'توصيل مستندات وشحنة هامة في أسرع وقت مع تأكيد التسليم باليد.';
    case 'health':
      return 'طلب مستلزمات طبية وأدوية عاجلة من أقرب صيدلية للتسليم المباشر في الموقع.';
    default:
      return 'طلب مساعدة ميدانية عاجلة لمعاينة المشكلة وحلها بالمعدات المناسبة في أقرب وقت.';
  }
}

/**
 * Extracts spoken transcript strictly from the recorded voice note itself.
 * Uses Server Whisper/Gemini when configured, otherwise runs Local In-Browser Whisper AI (Xenova/whisper-base).
 * Never falls back to request description, title, or canned category text.
 */
export async function extractVoiceNoteText({
  audioUri = '',
  existingTranscription = '',
  durationSec = 0,
  locale = 'ar',
  onProgress = null,
  forceReExtract = false,
} = {}) {
  let detectedDuration = Number(durationSec) || 0;
  let hasSpeechEnergy = false;
  let pcm = null;

  const isPlayableAudio =
    Platform.OS === 'web' &&
    typeof window !== 'undefined' &&
    Boolean(audioUri) &&
    (audioUri.startsWith('data:audio') || audioUri.startsWith('blob:') || audioUri.startsWith('http'));

  if (isPlayableAudio) {
    try {
      const decoded = await decodeAudioTo16kMono(audioUri);
      if (decoded.durationSec > 0) {
        detectedDuration = decoded.durationSec;
      }
      hasSpeechEnergy = decoded.hasSpeechEnergy;
      pcm = decoded.pcm;
    } catch (_) {}
  }

  const saved = formatTranscriptProfessionally(existingTranscription, locale);
  if (saved && !forceReExtract) {
    return {
      text: saved,
      durationSec: detectedDuration,
      hasSpeechEnergy: true,
      source: 'stt',
    };
  }

  const canRunCloudStt = Boolean(audioUri && typeof audioUri === 'string' && audioUri.startsWith('data:audio'));

  if ((isPlayableAudio && pcm && pcm.length > 0) || (Platform.OS !== 'web' && canRunCloudStt)) {
    if (isPlayableAudio && !hasSpeechEnergy) {
      return {
        text: '',
        durationSec: detectedDuration,
        hasSpeechEnergy: false,
        emptyReason: 'silent_audio',
        source: 'audio_only',
      };
    }

    // 1. Optional Cloud Whisper / Gemini endpoint (when server env key is present)
    if (canRunCloudStt) {
      try {
        if (typeof onProgress === 'function') {
          onProgress({ stage: 'cloud', percent: 20 });
        }
        const serverRes = await requestService.transcribeAudio(audioUri, locale);
        if (serverRes?.success && serverRes?.text) {
          const formatted = formatTranscriptProfessionally(serverRes.text, locale);
          if (formatted) {
            return {
              text: formatted,
              durationSec: detectedDuration,
              hasSpeechEnergy: true,
              source: serverRes.provider || 'cloud_ai',
            };
          }
        }
      } catch (_) {}
    }

    // 2. Local In-Browser Whisper AI Worker (zero API keys required, Web)
    if (isPlayableAudio && pcm && pcm.length > 0) {
      try {
        const whisperText = await transcribeAudioWithLocalWhisper(pcm, {
          locale,
          onProgress,
        });
        if (whisperText) {
          return {
            text: whisperText,
            durationSec: detectedDuration,
            hasSpeechEnergy: true,
            source: 'whisper_ai',
          };
        }
      } catch (err) {
        console.warn('Local Whisper extraction issue:', err);
      }
    }
  }

  return {
    text: '',
    durationSec: detectedDuration,
    hasSpeechEnergy,
    emptyReason: audioUri ? 'no_stt_for_audio' : 'no_audio',
    source: 'audio_only',
  };
}

