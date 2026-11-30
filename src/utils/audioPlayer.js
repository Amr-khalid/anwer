// Centralized Audio Player & Recorder Service
// Handles real audio playback and microphone voice recording across Web & Native
import { Platform } from 'react-native';

class AudioService {
  constructor() {
    this.currentAudio = null;
    this.activeCallbacks = null;
    this.mediaRecorder = null;
    this.audioStream = null;
    this.recordedChunks = [];
    this.recordStartTime = 0;
  }

  /**
   * Format seconds into mm:ss
   * @param {number} sec
   * @returns {string}
   */
  formatDuration(sec) {
    if (!sec || isNaN(sec) || sec < 0) return '00:00';
    const total = Math.floor(sec);
    const m = Math.floor(total / 60);
    const s = total % 60;
    return `${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`;
  }

  /**
   * Check if audio recording is supported in current environment
   */
  isRecordingSupported() {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      return Boolean(
        navigator?.mediaDevices?.getUserMedia &&
        typeof window.MediaRecorder !== 'undefined'
      );
    }
    return false;
  }

  /**
   * Start recording user voice from microphone
   * @returns {Promise<boolean>}
   */
  async startRecording() {
    if (Platform.OS !== 'web' || typeof window === 'undefined') {
      throw new Error('Audio recording only supported on Web in current build');
    }

    if (!this.isRecordingSupported()) {
      throw new Error('Microphone recording not supported by this browser');
    }

    // Stop any existing recording
    await this.cancelRecording();

    try {
      this.audioStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      this.recordedChunks = [];
      this.recordStartTime = Date.now();

      // Pick best supported mimeType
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

      this.mediaRecorder.start(200); // 200ms slice

      // Setup Web Audio AnalyserNode for live waveform frequency analysis
      try {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        if (AudioContextClass) {
          this.audioContext = new AudioContextClass();
          this.analyser = this.audioContext.createAnalyser();
          this.analyser.fftSize = 64;
          this.analyser.smoothingTimeConstant = 0.65;
          this.analyserSource = this.audioContext.createMediaStreamSource(this.audioStream);
          this.analyserSource.connect(this.analyser);
          this.freqDataArray = new Uint8Array(this.analyser.frequencyBinCount);
        }
      } catch (analyserErr) {
        // Fallback gracefully to algorithmic speech waveform if AudioContext is restricted
        this.analyser = null;
        this.audioContext = null;
      }

      return true;
    } catch (err) {
      this.cleanupStream();
      throw err;
    }
  }

  /**
   * Get normalized live frequency amplitudes for recording waveform bars
   * @param {number} numBars
   * @returns {number[] | null} Array of normalized heights (0.15 to 1.0)
   */
  getLiveAudioLevels(numBars = 24) {
    if (this.analyser && this.freqDataArray) {
      try {
        this.analyser.getByteFrequencyData(this.freqDataArray);
        const binCount = this.freqDataArray.length;
        const levels = [];
        const step = binCount / numBars;
        for (let i = 0; i < numBars; i++) {
          const startIdx = Math.floor(i * step);
          const endIdx = Math.min(binCount, Math.floor((i + 1) * step));
          let sum = 0;
          let count = 0;
          for (let j = startIdx; j < endIdx; j++) {
            sum += this.freqDataArray[j];
            count++;
          }
          const avg = count > 0 ? sum / count : 0;
          // Scale smoothly: baseline resting 0.15, max 1.0
          const normalized = Math.max(0.15, Math.min(1.0, 0.15 + (avg / 200) * 0.85));
          levels.push(normalized);
        }
        return levels;
      } catch (e) {
        return null;
      }
    }
    return null;
  }

  /**
   * Stop recording and get the real audio as Base64 Data URI
   * @returns {Promise<{ audioUri: string, duration: number }>}
   */
  async stopRecording() {
    if (!this.mediaRecorder) {
      throw new Error('No active recording');
    }

    return new Promise((resolve, reject) => {
      const rec = this.mediaRecorder;
      const stream = this.audioStream;
      const startTime = this.recordStartTime;

      rec.onstop = async () => {
        try {
          const duration = Math.max(1, Math.round((Date.now() - startTime) / 1000));
          const mimeType = rec.mimeType || 'audio/webm';
          const blob = new Blob(this.recordedChunks, { type: mimeType });

          // Convert blob to Base64 Data URI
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

      // Stop recorder
      rec.stop();
    });
  }

  /**
   * Cancel and discard recording
   */
  cancelRecording() {
    if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
      try {
        this.mediaRecorder.stop();
      } catch (e) {}
    }
    this.cleanupStream();
    this.recordedChunks = [];
  }

  cleanupStream() {
    if (this.analyserSource) {
      try {
        this.analyserSource.disconnect();
      } catch (e) {}
      this.analyserSource = null;
    }
    if (this.analyser) {
      this.analyser = null;
    }
    if (this.audioContext) {
      try {
        this.audioContext.close();
      } catch (e) {}
      this.audioContext = null;
    }
    if (this.audioStream) {
      try {
        this.audioStream.getTracks().forEach((track) => track.stop());
      } catch (e) {}
      this.audioStream = null;
    }
    this.mediaRecorder = null;
  }

  /**
   * Play real audio from URI (Base64 data URI, blob URL, or HTTP URL)
   * @param {string} audioUri
   * @param {object} callbacks { onProgress, onEnded, onError }
   */
  play(audioUri, callbacks = {}) {
    this.stop(); // Stop any currently playing audio

    if (!audioUri) {
      if (callbacks.onError) callbacks.onError(new Error('No audio URI provided'));
      return;
    }

    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.Audio) {
      try {
        const audio = new window.Audio(audioUri);
        this.currentAudio = audio;
        this.activeCallbacks = callbacks;

        audio.ontimeupdate = () => {
          if (callbacks.onProgress) {
            callbacks.onProgress(audio.currentTime, audio.duration || 0);
          }
        };

        audio.onended = () => {
          this.currentAudio = null;
          if (callbacks.onEnded) callbacks.onEnded();
        };

        audio.onerror = (err) => {
          this.currentAudio = null;
          if (callbacks.onError) callbacks.onError(err);
        };

        const playPromise = audio.play();
        if (playPromise !== undefined) {
          playPromise.catch((err) => {
            this.currentAudio = null;
            if (callbacks.onError) callbacks.onError(err);
          });
        }
      } catch (err) {
        this.currentAudio = null;
        if (callbacks.onError) callbacks.onError(err);
      }
    }
  }

  /**
   * Pause current playback
   */
  pause() {
    if (this.currentAudio && typeof this.currentAudio.pause === 'function') {
      this.currentAudio.pause();
    }
  }

  /**
   * Resume paused playback
   */
  resume() {
    if (this.currentAudio && typeof this.currentAudio.play === 'function') {
      this.currentAudio.play().catch(() => {});
    }
  }

  /**
   * Seek current playback to specific second
   * @param {number} seconds
   */
  seek(seconds) {
    if (this.currentAudio && !isNaN(seconds)) {
      try {
        const target = Math.max(0, Math.min(seconds, this.currentAudio.duration || seconds));
        this.currentAudio.currentTime = target;
      } catch (e) {}
    }
  }

  /**
   * Stop current playback and reset
   */
  stop() {
    if (this.currentAudio) {
      try {
        this.currentAudio.pause();
        this.currentAudio.currentTime = 0;
      } catch (e) {}
      this.currentAudio = null;
    }
    if (this.activeCallbacks?.onEnded) {
      const cb = this.activeCallbacks.onEnded;
      this.activeCallbacks = null;
      cb();
    } else {
      this.activeCallbacks = null;
    }
  }
}

export const audioService = new AudioService();

