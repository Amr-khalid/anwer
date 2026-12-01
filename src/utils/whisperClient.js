// Client-Side AI Speech-to-Text Engine (OpenAI Whisper via @huggingface/transformers Web Worker)
// Decodes recorded WebM/Opus/WAV/M4A audio into 16kHz mono PCM using Web Audio API and transcribes real speech.
// Governed by AGENTS.md & GEMINI.md - Zero Emojis, Zero Fake Fallbacks

const TRANSFORMERS_ESM_URL = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.5.1/+esm';
const WHISPER_MODEL_ID = 'Xenova/whisper-base';

let singletonWorker = null;
let singletonWorkerUrl = null;
let nextJobId = 1;
const pendingJobs = new Map();

const WORKER_SCRIPT = `
let transcriberPromise = null;
let activeLang = null;

async function getTranscriber(onProgress) {
  if (!transcriberPromise) {
    transcriberPromise = (async () => {
      const { pipeline, env } = await import('${TRANSFORMERS_ESM_URL}');
      env.allowLocalModels = false;
      env.useBrowserCache = true;
      if (env.backends && env.backends.onnx && env.backends.onnx.wasm) {
        env.backends.onnx.wasm.numThreads = 1;
      }
      return pipeline('automatic-speech-recognition', '${WHISPER_MODEL_ID}', {
        dtype: 'q8',
        device: 'wasm',
        progress_callback: (info) => {
          if (info && typeof info.progress === 'number') {
            onProgress('loading', Math.min(99, Math.round(info.progress)));
          } else if (info && info.status === 'ready') {
            onProgress('transcribing', 100);
          }
        },
      });
    })();
  }
  return transcriberPromise;
}

self.onmessage = async (event) => {
  const { id, pcmBuffer, language } = event.data || {};
  if (!id || !pcmBuffer) return;
  const sendProgress = (stage, percent) => {
    self.postMessage({ type: 'progress', id, stage, percent });
  };
  try {
    sendProgress('loading', 5);
    const transcriber = await getTranscriber(sendProgress);
    sendProgress('transcribing', 100);
    const audio = new Float32Array(pcmBuffer);
    const result = await transcriber(audio, {
      language: language === 'en' ? 'english' : 'arabic',
      task: 'transcribe',
      chunk_length_s: 30,
      stride_length_s: 5,
      return_timestamps: false,
    });
    const text = Array.isArray(result)
      ? result.map((r) => r?.text || '').join(' ')
      : String(result?.text || '');
    self.postMessage({ type: 'done', id, text });
  } catch (err) {
    transcriberPromise = null;
    self.postMessage({ type: 'error', id, error: err?.message || String(err) });
  }
};
`;

function ensureWorker() {
  if (typeof window === 'undefined' || typeof Worker === 'undefined' || typeof Blob === 'undefined') {
    throw new Error('Web Worker environment unavailable');
  }
  if (!singletonWorker) {
    const blob = new Blob([WORKER_SCRIPT], { type: 'application/javascript' });
    singletonWorkerUrl = URL.createObjectURL(blob);
    singletonWorker = new Worker(singletonWorkerUrl, { type: 'module' });
    singletonWorker.onmessage = (event) => {
      const msg = event.data || {};
      const job = pendingJobs.get(msg.id);
      if (!job) return;
      if (msg.type === 'progress') {
        if (typeof job.onProgress === 'function') {
          job.onProgress({ stage: msg.stage, percent: msg.percent });
        }
      } else if (msg.type === 'done') {
        pendingJobs.delete(msg.id);
        job.resolve(msg.text || '');
      } else if (msg.type === 'error') {
        pendingJobs.delete(msg.id);
        job.reject(new Error(msg.error || 'Whisper inference error'));
      }
    };
    singletonWorker.onerror = (err) => {
      for (const [, job] of pendingJobs) {
        job.reject(new Error(err?.message || 'Whisper worker crashed'));
      }
      pendingJobs.clear();
      try {
        singletonWorker.terminate();
      } catch (_) {}
      if (singletonWorkerUrl) {
        try {
          URL.revokeObjectURL(singletonWorkerUrl);
        } catch (_) {}
      }
      singletonWorker = null;
      singletonWorkerUrl = null;
    };
  }
  return singletonWorker;
}

/**
 * Decodes an encoded audio URI (WebM/Opus/WAV/M4A/MP3) into normalized 16kHz mono Float32 PCM.
 */
export async function decodeAudioTo16kMono(audioUri) {
  if (typeof window === 'undefined' || !audioUri) {
    return { pcm: null, durationSec: 0, hasSpeechEnergy: false };
  }
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  const OfflineCtx = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  if (!AudioCtx) {
    return { pcm: null, durationSec: 0, hasSpeechEnergy: false };
  }

  const res = await fetch(audioUri);
  const arrayBuffer = await res.arrayBuffer();
  const ctx = new AudioCtx();
  let decoded;
  try {
    decoded = await ctx.decodeAudioData(arrayBuffer);
  } finally {
    try {
      ctx.close();
    } catch (_) {}
  }

  const rawDuration = Number(decoded?.duration);
  const durationSec = Number.isFinite(rawDuration) && rawDuration > 0 ? Math.max(1, Math.round(rawDuration)) : 0;
  if (!decoded || !rawDuration || rawDuration <= 0) {
    return { pcm: null, durationSec, hasSpeechEnergy: false };
  }

  let pcm;
  const targetRate = 16000;
  if (OfflineCtx) {
    const frameCount = Math.max(1, Math.ceil(rawDuration * targetRate));
    const offline = new OfflineCtx(1, frameCount, targetRate);
    const src = offline.createBufferSource();
    src.buffer = decoded;
    src.connect(offline.destination);
    src.start(0);
    const rendered = await offline.startRendering();
    pcm = rendered.getChannelData(0);
  } else {
    pcm = decoded.getChannelData(0);
  }

  let sumSq = 0;
  let peak = 0;
  for (let i = 0; i < pcm.length; i++) {
    const abs = Math.abs(pcm[i]);
    if (abs > peak) peak = abs;
    sumSq += pcm[i] * pcm[i];
  }
  const rms = pcm.length > 0 ? Math.sqrt(sumSq / pcm.length) : 0;
  const hasSpeechEnergy = rms > 0.0015 && peak > 0.01;

  // Normalize quiet microphone recordings smoothly toward 0.85 peak without clipping noise floor
  let normalized = pcm;
  if (hasSpeechEnergy && peak < 0.75) {
    const gain = Math.min(4.0, 0.85 / peak);
    normalized = new Float32Array(pcm.length);
    for (let i = 0; i < pcm.length; i++) {
      normalized[i] = Math.max(-1, Math.min(1, pcm[i] * gain));
    }
  } else {
    normalized = new Float32Array(pcm);
  }

  return { pcm: normalized, durationSec, hasSpeechEnergy };
}

/**
 * Cleans raw STT output into crisp, readable Arabic or English text.
 */
export function formatTranscriptProfessionally(rawText, locale = 'ar') {
  let text = String(rawText || '').trim();
  if (!text) return '';

  // Remove common non-speech bracketed annotations emitted by ASR models
  text = text
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/\((?:موسيقى|صمت|ضحك|تصفيق|music|silence|applause)\)/gi, ' ')
    .replace(/(?:شكراً على المشاهدة|اشتركوا في القناة|Thank you for watching\.?|Thanks for watching\.?)/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!text) return '';

  // Collapse accidental consecutive repeated identical words (e.g. decoding loops of 3+ repeats)
  const words = text.split(' ');
  const cleanedWords = [];
  for (const w of words) {
    const len = cleanedWords.length;
    if (len >= 2 && cleanedWords[len - 1] === w && cleanedWords[len - 2] === w) {
      continue;
    }
    cleanedWords.push(w);
  }
  text = cleanedWords.join(' ').trim();

  if (!text) return '';

  // Clean punctuation spacing
  text = text
    .replace(/\s+([،,.!؟?])/g, '$1')
    .replace(/([،,.!؟?])([^\s])/g, '$1 $2')
    .replace(/\s+/g, ' ')
    .trim();

  if (locale === 'en' && text.length > 1) {
    text = text.charAt(0).toUpperCase() + text.slice(1);
  }

  return text;
}

/**
 * Runs real Whisper Speech-to-Text inside a dedicated browser Web Worker.
 */
export async function transcribeAudioWithLocalWhisper(pcmFloat32, { locale = 'ar', onProgress, timeoutMs = 120000 } = {}) {
  if (!pcmFloat32 || pcmFloat32.length === 0) return '';
  const worker = ensureWorker();
  const id = nextJobId++;
  const copy = new Float32Array(pcmFloat32);

  const rawText = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      pendingJobs.delete(id);
      reject(new Error('Whisper transcription timed out'));
    }, timeoutMs);

    pendingJobs.set(id, {
      onProgress,
      resolve: (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      reject: (err) => {
        clearTimeout(timer);
        reject(err);
      },
    });

    worker.postMessage(
      {
        id,
        pcmBuffer: copy.buffer,
        language: locale === 'en' ? 'en' : 'ar',
      },
      [copy.buffer]
    );
  });

  return formatTranscriptProfessionally(rawText, locale);
}
