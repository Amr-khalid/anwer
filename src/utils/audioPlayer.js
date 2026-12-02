// Centralized Audio Player & Recorder Service
// Handles real audio playback, live frequency analysis, and microphone recording across Web & Native
import { Platform } from 'react-native';
import {
  createAudioPlayer,
  setAudioModeAsync,
  requestRecordingPermissionsAsync,
  RecordingPresets,
  AudioModule,
} from 'expo-audio';
import { File, Paths } from 'expo-file-system';

const BASE64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

export function isPlayableAudioUri(uri) {
  if (!uri || typeof uri !== 'string') return false;
  const trimmed = uri.trim();
  return Boolean(
    trimmed.startsWith('data:audio') ||
      trimmed.startsWith('http://') ||
      trimmed.startsWith('https://') ||
      trimmed.startsWith('blob:') ||
      trimmed.startsWith('file://') ||
      trimmed.startsWith('content://') ||
      trimmed.endsWith('.mp3') ||
      trimmed.endsWith('.webm') ||
      trimmed.endsWith('.m4a') ||
      trimmed.endsWith('.wav') ||
      trimmed.endsWith('.ogg') ||
      trimmed.endsWith('.aac')
  );
}

function decodeBase64ToUint8Array(base64Str) {
  const clean = String(base64Str || '').replace(/[^A-Za-z0-9+/=]/g, '');
  const len = clean.length;
  let pad = 0;
  if (len >= 2 && clean[len - 1] === '=') pad++;
  if (len >= 2 && clean[len - 2] === '=') pad++;
  const byteLen = Math.max(0, Math.floor((len * 3) / 4) - pad);
  const bytes = new Uint8Array(byteLen);
  let byteIdx = 0;

  for (let i = 0; i < len; i += 4) {
    const c1 = BASE64_CHARS.indexOf(clean[i]);
    const c2 = BASE64_CHARS.indexOf(clean[i + 1]);
    const c3 = clean[i + 2] === '=' ? 0 : BASE64_CHARS.indexOf(clean[i + 2]);
    const c4 = clean[i + 3] === '=' ? 0 : BASE64_CHARS.indexOf(clean[i + 3]);
    if (c1 < 0 || c2 < 0) continue;
    const triplet = (c1 << 18) | (c2 << 12) | ((Math.max(0, c3) & 63) << 6) | (Math.max(0, c4) & 63);
    if (byteIdx < byteLen) bytes[byteIdx++] = (triplet >> 16) & 255;
    if (byteIdx < byteLen && clean[i + 2] !== '=') bytes[byteIdx++] = (triplet >> 8) & 255;
    if (byteIdx < byteLen && clean[i + 3] !== '=') bytes[byteIdx++] = triplet & 255;
  }
  return bytes;
}

function getExtensionFromMime(mimeType = '') {
  const m = String(mimeType).toLowerCase();
  if (m.includes('mp4') || m.includes('m4a') || m.includes('aac')) return '.m4a';
  if (m.includes('mpeg') || m.includes('mp3')) return '.mp3';
  if (m.includes('wav')) return '.wav';
  if (m.includes('ogg')) return '.ogg';
  if (m.includes('3gp')) return '.3gp';
  return '.webm';
}

function hashStringShort(str) {
  let h = 2166136261;
  const sample = String(str || '').slice(0, 256) + String(str || '').slice(-128);
  for (let i = 0; i < sample.length; i++) {
    h ^= sample.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

function resolveNativePlayableUri(audioUri) {
  if (!audioUri || typeof audioUri !== 'string') return '';
  if (!audioUri.startsWith('data:')) {
    return audioUri;
  }
  const commaIdx = audioUri.indexOf(',');
  if (commaIdx === -1) return audioUri;
  const header = audioUri.slice(5, commaIdx);
  const base64Data = audioUri.slice(commaIdx + 1);
  const mimeType = header.split(';')[0] || 'audio/mp4';
  const ext = getExtensionFromMime(mimeType);
  const fileName = `voice_${hashStringShort(audioUri)}_${audioUri.length}${ext}`;
  const cacheFile = new File(Paths.cache, fileName);
  if (!cacheFile.exists) {
    const bytes = decodeBase64ToUint8Array(base64Data);
    cacheFile.create({ overwrite: true });
    cacheFile.write(bytes);
  }
  return cacheFile.uri;
}

function readAnalyserBands(analyser, freqDataArray, numBars = 24) {
  if (!analyser || !freqDataArray) return null;
  try {
    analyser.getByteFrequencyData(freqDataArray);
    const binCount = freqDataArray.length;
    const levels = [];
    const step = binCount / numBars;
    for (let i = 0; i < numBars; i++) {
      const startIdx = Math.floor(i * step);
      const endIdx = Math.min(binCount, Math.floor((i + 1) * step));
      let sum = 0;
      let count = 0;
      for (let j = startIdx; j < endIdx; j++) {
        sum += freqDataArray[j];
        count++;
      }
      const avg = count > 0 ? sum / count : 0;
      const normalized = Math.max(0.16, Math.min(1.0, 0.16 + (avg / 190) * 0.84));
      levels.push(normalized);
    }
    return levels;
  } catch (_) {
    return null;
  }
}

function dataUriToBlob(dataUri) {
  if (!dataUri || typeof dataUri !== 'string' || !dataUri.startsWith('data:')) {
    return null;
  }
  try {
    const commaIdx = dataUri.indexOf(',');
    if (commaIdx === -1) return null;
    const header = dataUri.slice(5, commaIdx);
    const base64Data = dataUri.slice(commaIdx + 1);
    const mimeType = header.split(';')[0] || 'audio/webm';
    const binary = window.atob(base64Data);
    const len = binary.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new Blob([bytes], { type: mimeType });
  } catch (_) {
    return null;
  }
}

class AudioService {
  constructor() {
    this.currentAudio = null;
    this.nativePlayer = null;
    this.nativeSub = null;
    this.nativePaused = false;
    this.nativeRecorder = null;
    this.nativePlaybackGen = 0;
    this.activeUri = '';
    this.activeObjectUrl = '';
    this.activeCallbacks = null;
    this.resolvedDuration = 0;
    this.progressTimer = null;

    this.playbackContext = null;
    this.playbackSource = null;
    this.playbackAnalyser = null;
    this.playbackFreqArray = null;

    this.mediaRecorder = null;
    this.audioStream = null;
    this.audioContext = null;
    this.analyser = null;
    this.analyserSource = null;
    this.freqDataArray = null;
    this.recordedChunks = [];
    this.recordStartTime = 0;
  }

  formatDuration(sec) {
    if (!sec || !Number.isFinite(sec) || sec < 0) return '00:00';
    const total = Math.floor(sec);
    const m = Math.floor(total / 60);
    const s = total % 60;
    return `${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`;
  }

  isRecordingSupported() {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      return Boolean(
        navigator?.mediaDevices?.getUserMedia &&
          typeof window.MediaRecorder !== 'undefined'
      );
    }
    return Boolean(AudioModule && AudioModule.AudioRecorder);
  }

  async startRecording() {
    if (Platform.OS !== 'web') {
      this.stop();
      await this.cancelRecording();
      const perm = await requestRecordingPermissionsAsync();
      if (!perm?.granted) {
        throw new Error('Microphone permission denied');
      }
      await setAudioModeAsync({
        playsInSilentMode: true,
        interruptionMode: 'doNotMix',
      }).catch(() => {});
      const recorder = new AudioModule.AudioRecorder(RecordingPresets.HIGH_QUALITY);
      await recorder.prepareToRecordAsync(RecordingPresets.HIGH_QUALITY);
      this.nativeRecorder = recorder;
      this.recordStartTime = Date.now();
      recorder.record();
      return true;
    }

    if (typeof window === 'undefined') {
      throw new Error('Audio recording unavailable');
    }

    if (!this.isRecordingSupported()) {
      throw new Error('Microphone recording not supported by this browser');
    }

    this.stop();
    await this.cancelRecording();

    try {
      this.audioStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      this.recordedChunks = [];
      this.recordStartTime = Date.now();

      let mimeType = 'audio/webm;codecs=opus';
      if (!MediaRecorder.isTypeSupported('audio/webm;codecs=opus')) {
        if (MediaRecorder.isTypeSupported('audio/webm')) {
          mimeType = 'audio/webm';
        } else if (MediaRecorder.isTypeSupported('audio/mp4')) {
          mimeType = 'audio/mp4';
        } else {
          mimeType = '';
        }
      }

      const options = mimeType ? { mimeType } : undefined;
      this.mediaRecorder = new MediaRecorder(this.audioStream, options);

      this.mediaRecorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          this.recordedChunks.push(event.data);
        }
      };

      this.mediaRecorder.start(150);

      try {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        if (AudioContextClass) {
          this.audioContext = new AudioContextClass();
          this.analyser = this.audioContext.createAnalyser();
          this.analyser.fftSize = 64;
          this.analyser.smoothingTimeConstant = 0.72;
          this.analyserSource = this.audioContext.createMediaStreamSource(this.audioStream);
          this.analyserSource.connect(this.analyser);
          this.freqDataArray = new Uint8Array(this.analyser.frequencyBinCount);
        }
      } catch (_) {
        this.analyser = null;
        this.audioContext = null;
      }

      return true;
    } catch (err) {
      this.cleanupStream();
      throw err;
    }
  }

  getLiveAudioLevels(numBars = 24) {
    return readAnalyserBands(this.analyser, this.freqDataArray, numBars);
  }

  getLivePlaybackLevels(numBars = 24) {
    return readAnalyserBands(this.playbackAnalyser, this.playbackFreqArray, numBars);
  }

  async stopRecording() {
    if (Platform.OS !== 'web') {
      const rec = this.nativeRecorder;
      if (!rec) {
        throw new Error('No active recording');
      }
      this.nativeRecorder = null;
      const startTime = this.recordStartTime;
      await rec.stop();
      const duration = Math.max(1, Math.round((Date.now() - startTime) / 1000));
      const uri = rec.uri || '';
      let audioUri = uri;
      if (uri) {
        try {
          const recFile = new File(uri);
          const base64 = await recFile.base64();
          if (base64) {
            audioUri = `data:audio/mp4;base64,${base64}`;
          }
        } catch (_) {}
      }
      return { audioUri, duration };
    }

    if (!this.mediaRecorder) {
      throw new Error('No active recording');
    }

    return new Promise((resolve, reject) => {
      const rec = this.mediaRecorder;
      const startTime = this.recordStartTime;

      rec.onstop = async () => {
        try {
          const duration = Math.max(1, Math.round((Date.now() - startTime) / 1000));
          const mimeType = rec.mimeType || 'audio/webm';
          const blob = new Blob(this.recordedChunks, { type: mimeType });

          const reader = new FileReader();
          reader.onloadend = () => {
            const audioUri = reader.result;
            this.cleanupStream();
            resolve({ audioUri, duration });
          };
          reader.onerror = (e) => {
            this.cleanupStream();
            reject(e);
          };
          reader.readAsDataURL(blob);
        } catch (err) {
          this.cleanupStream();
          reject(err);
        }
      };

      rec.onerror = (err) => {
        this.cleanupStream();
        reject(err);
      };

      try {
        if (rec.state === 'recording' && typeof rec.requestData === 'function') {
          rec.requestData();
        }
      } catch (_) {}
      rec.stop();
    });
  }

  cancelRecording() {
    if (this.nativeRecorder) {
      try {
        this.nativeRecorder.stop().catch(() => {});
      } catch (_) {}
      this.nativeRecorder = null;
    }
    if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
      try {
        this.mediaRecorder.stop();
      } catch (_) {}
    }
    this.cleanupStream();
    this.recordedChunks = [];
  }

  cleanupStream() {
    if (this.analyserSource) {
      try {
        this.analyserSource.disconnect();
      } catch (_) {}
      this.analyserSource = null;
    }
    this.analyser = null;
    this.freqDataArray = null;
    if (this.audioContext) {
      try {
        this.audioContext.close();
      } catch (_) {}
      this.audioContext = null;
    }
    if (this.audioStream) {
      try {
        this.audioStream.getTracks().forEach((track) => track.stop());
      } catch (_) {}
      this.audioStream = null;
    }
    this.mediaRecorder = null;
  }

  cleanupPlaybackAnalyser() {
    if (this.progressTimer) {
      clearInterval(this.progressTimer);
      this.progressTimer = null;
    }
    if (this.playbackSource) {
      try {
        this.playbackSource.disconnect();
      } catch (_) {}
      this.playbackSource = null;
    }
    this.playbackAnalyser = null;
    this.playbackFreqArray = null;
    if (this.playbackContext) {
      try {
        this.playbackContext.close();
      } catch (_) {}
      this.playbackContext = null;
    }
  }

  isPausedFor(audioUri) {
    if (Platform.OS !== 'web') {
      return Boolean(
        this.nativePlayer &&
          audioUri &&
          this.activeUri === audioUri &&
          this.nativePaused
      );
    }
    return Boolean(
      this.currentAudio &&
        audioUri &&
        this.activeUri === audioUri &&
        this.currentAudio.paused &&
        !this.currentAudio.ended
    );
  }

  startProgressTicker() {
    if (this.progressTimer) clearInterval(this.progressTimer);
    this.progressTimer = setInterval(() => {
      if (!this.currentAudio || this.currentAudio.paused) return;
      const rawDur = this.currentAudio.duration;
      const finiteDur =
        Number.isFinite(rawDur) && rawDur > 0 ? rawDur : this.resolvedDuration || 0;
      if (this.activeCallbacks?.onProgress) {
        this.activeCallbacks.onProgress(this.currentAudio.currentTime || 0, finiteDur);
      }
    }, 45);
  }

  async resolveFiniteDuration(sourceUrl, blobOrNull) {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return 0;
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return 0;
      const arrBuf = blobOrNull
        ? await blobOrNull.arrayBuffer()
        : await (await fetch(sourceUrl)).arrayBuffer();
      const ctx = new AudioContextClass();
      const decoded = await ctx.decodeAudioData(arrBuf);
      const dur = decoded?.duration && Number.isFinite(decoded.duration) ? decoded.duration : 0;
      try {
        ctx.close();
      } catch (_) {}
      return dur;
    } catch (_) {
      return 0;
    }
  }

  play(audioUri, callbacks = {}) {
    if (!audioUri) {
      if (callbacks.onError) callbacks.onError(new Error('No audio URI provided'));
      return;
    }

    // Resume seamlessly if paused on the exact same recording
    if (this.isPausedFor(audioUri)) {
      this.activeCallbacks = callbacks;
      this.resume();
      return;
    }

    this.stop();

    if (Platform.OS !== 'web') {
      const gen = ++this.nativePlaybackGen;
      this.activeUri = audioUri;
      this.activeCallbacks = callbacks;
      this.resolvedDuration = Number(callbacks.fallbackDuration) || 0;
      this.nativePaused = false;

      (async () => {
        try {
          await setAudioModeAsync({
            playsInSilentMode: true,
            shouldPlayInBackground: false,
            interruptionMode: 'doNotMix',
          }).catch(() => {});

          if (gen !== this.nativePlaybackGen) return;

          const playableUri = resolveNativePlayableUri(audioUri);
          const player = createAudioPlayer({ uri: playableUri }, { updateInterval: 100 });
          if (gen !== this.nativePlaybackGen) {
            try { player.remove(); } catch (_) {}
            return;
          }

          this.nativePlayer = player;
          this.nativeSub = player.addListener('playbackStatusUpdate', (status) => {
            if (gen !== this.nativePlaybackGen) return;
            const cur = Number(status?.currentTime) || 0;
            const dur =
              Number.isFinite(status?.duration) && status.duration > 0
                ? status.duration
                : this.resolvedDuration || 0;
            if (dur > 0) this.resolvedDuration = dur;

            if (status?.didJustFinish) {
              const cb = this.activeCallbacks?.onEnded;
              this.stop();
              if (cb) cb();
              return;
            }
            if (this.activeCallbacks?.onProgress && (status?.playing || cur > 0)) {
              this.activeCallbacks.onProgress(cur, dur);
            }
          });

          player.play();
        } catch (err) {
          if (gen !== this.nativePlaybackGen) return;
          const cb = this.activeCallbacks?.onError;
          this.stop();
          if (cb) cb(err);
        }
      })();
      return;
    }

    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.Audio) {
      try {
        const blob = dataUriToBlob(audioUri);
        const playUrl = blob ? URL.createObjectURL(blob) : audioUri;
        if (blob) {
          this.activeObjectUrl = playUrl;
        }

        const audio = new window.Audio();
        if (!playUrl.startsWith('blob:') && !playUrl.startsWith('data:')) {
          audio.crossOrigin = 'anonymous';
        }
        audio.preload = 'auto';
        audio.src = playUrl;

        this.currentAudio = audio;
        this.activeUri = audioUri;
        this.activeCallbacks = callbacks;
        this.resolvedDuration = Number(callbacks.fallbackDuration) || 0;

        // Decode true duration for Chrome WebM MediaRecorder clips that report Infinity duration
        this.resolveFiniteDuration(playUrl, blob).then((decodedDur) => {
          if (this.currentAudio === audio && decodedDur > 0) {
            this.resolvedDuration = decodedDur;
            if (this.activeCallbacks?.onProgress) {
              this.activeCallbacks.onProgress(audio.currentTime || 0, decodedDur);
            }
          }
        });

        audio.onloadedmetadata = () => {
          if (Number.isFinite(audio.duration) && audio.duration > 0) {
            this.resolvedDuration = audio.duration;
          }
          if (this.activeCallbacks?.onProgress) {
            this.activeCallbacks.onProgress(audio.currentTime || 0, this.resolvedDuration || 0);
          }
        };

        // Attach Web Audio AnalyserNode so playback waveform bars bounce cleanly to real audio
        try {
          const AudioContextClass = window.AudioContext || window.webkitAudioContext;
          if (AudioContextClass) {
            this.playbackContext = new AudioContextClass();
            this.playbackAnalyser = this.playbackContext.createAnalyser();
            this.playbackAnalyser.fftSize = 64;
            this.playbackAnalyser.smoothingTimeConstant = 0.72;
            this.playbackSource = this.playbackContext.createMediaElementSource(audio);
            this.playbackSource.connect(this.playbackAnalyser);
            this.playbackAnalyser.connect(this.playbackContext.destination);
            this.playbackFreqArray = new Uint8Array(this.playbackAnalyser.frequencyBinCount);
          }
        } catch (_) {
          this.cleanupPlaybackAnalyser();
        }

        audio.ontimeupdate = () => {
          const rawDur = audio.duration;
          const finiteDur =
            Number.isFinite(rawDur) && rawDur > 0 ? rawDur : this.resolvedDuration || 0;
          if (this.activeCallbacks?.onProgress) {
            this.activeCallbacks.onProgress(audio.currentTime || 0, finiteDur);
          }
        };

        audio.onended = () => {
          const cb = this.activeCallbacks?.onEnded;
          this.stop();
          if (cb) cb();
        };

        audio.onerror = (err) => {
          const cb = this.activeCallbacks?.onError;
          this.stop();
          if (cb) cb(err);
        };

        const playPromise = audio.play();
        if (playPromise !== undefined) {
          playPromise
            .then(() => {
              if (this.playbackContext && this.playbackContext.state === 'suspended') {
                this.playbackContext.resume().catch(() => {});
              }
              this.startProgressTicker();
            })
            .catch((err) => {
              const cb = this.activeCallbacks?.onError;
              this.stop();
              if (cb) cb(err);
            });
        } else {
          this.startProgressTicker();
        }
      } catch (err) {
        this.stop();
        if (callbacks.onError) callbacks.onError(err);
      }
    }
  }

  pause() {
    if (Platform.OS !== 'web') {
      this.nativePaused = true;
      if (this.nativePlayer) {
        try {
          this.nativePlayer.pause();
        } catch (_) {}
      }
      return;
    }
    if (this.progressTimer) {
      clearInterval(this.progressTimer);
      this.progressTimer = null;
    }
    if (this.currentAudio && typeof this.currentAudio.pause === 'function') {
      try {
        this.currentAudio.pause();
      } catch (_) {}
    }
  }

  resume() {
    if (Platform.OS !== 'web') {
      this.nativePaused = false;
      if (this.nativePlayer) {
        try {
          this.nativePlayer.play();
        } catch (_) {}
      }
      return;
    }
    if (this.currentAudio && typeof this.currentAudio.play === 'function') {
      if (this.playbackContext && this.playbackContext.state === 'suspended') {
        this.playbackContext.resume().catch(() => {});
      }
      this.currentAudio
        .play()
        .then(() => {
          this.startProgressTicker();
        })
        .catch(() => {});
    }
  }

  seek(seconds) {
    if (Platform.OS !== 'web') {
      if (this.nativePlayer && Number.isFinite(seconds)) {
        try {
          const rawDur = this.nativePlayer.duration;
          const maxDur =
            Number.isFinite(rawDur) && rawDur > 0 ? rawDur : this.resolvedDuration || seconds;
          const target = Math.max(0, Math.min(seconds, maxDur));
          this.nativePlayer.seekTo(target).catch(() => {});
          if (this.activeCallbacks?.onProgress) {
            this.activeCallbacks.onProgress(target, maxDur);
          }
        } catch (_) {}
      }
      return;
    }
    if (this.currentAudio && Number.isFinite(seconds)) {
      try {
        const rawDur = this.currentAudio.duration;
        const maxDur =
          Number.isFinite(rawDur) && rawDur > 0 ? rawDur : this.resolvedDuration || seconds;
        const target = Math.max(0, Math.min(seconds, maxDur));
        this.currentAudio.currentTime = target;
        if (this.activeCallbacks?.onProgress) {
          this.activeCallbacks.onProgress(target, maxDur);
        }
      } catch (_) {}
    }
  }

  stop() {
    this.nativePlaybackGen += 1;
    this.nativePaused = false;
    if (this.nativeSub) {
      try {
        this.nativeSub.remove();
      } catch (_) {}
      this.nativeSub = null;
    }
    if (this.nativePlayer) {
      try {
        this.nativePlayer.pause();
        this.nativePlayer.remove();
      } catch (_) {}
      this.nativePlayer = null;
    }
    this.cleanupPlaybackAnalyser();
    if (this.currentAudio) {
      try {
        this.currentAudio.ontimeupdate = null;
        this.currentAudio.onended = null;
        this.currentAudio.onerror = null;
        this.currentAudio.onloadedmetadata = null;
        this.currentAudio.pause();
        this.currentAudio.currentTime = 0;
        this.currentAudio.src = '';
      } catch (_) {}
      this.currentAudio = null;
    }
    if (this.activeObjectUrl && typeof URL !== 'undefined' && URL.revokeObjectURL) {
      try {
        URL.revokeObjectURL(this.activeObjectUrl);
      } catch (_) {}
      this.activeObjectUrl = '';
    }
    this.activeUri = '';
    this.resolvedDuration = 0;
    this.activeCallbacks = null;
  }
}

export const audioService = new AudioService();
