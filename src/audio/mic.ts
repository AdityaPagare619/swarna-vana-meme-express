// Push-to-talk microphone capture for Swarna Vana Express.
// Wraps navigator.mediaDevices.getUserMedia + MediaRecorder with:
//   - live RMS audio level metering (0..1) for waveform bars
//   - hard max duration (default 28s, safely under Saaras/Dictate 30s limit)
//   - clean base64 encoding + mimeType + durationSec
//   - graceful human-readable errors when permission is denied or unavailable

export interface MicRecording {
  audioBase64: string;
  mimeType: string;
  durationSec: number;
}

export type MicErrorCode =
  | 'unsupported'
  | 'permission-denied'
  | 'no-device'
  | 'busy'
  | 'empty'
  | 'aborted'
  | 'unknown';

export class MicError extends Error {
  readonly code: MicErrorCode;
  constructor(code: MicErrorCode, message: string) {
    super(message);
    this.name = 'MicError';
    this.code = code;
  }
}

export interface MicStartOptions {
  maxDurationSec?: number;
  onLevel?: (rms: number) => void;
  onAutoStop?: (recording: MicRecording) => void;
  onError?: (err: MicError) => void;
}

const PREFERRED_MIME_TYPES = [
  'audio/webm;codecs=opus',
  'audio/webm',
  'audio/ogg;codecs=opus',
  'audio/mp4',
];

function pickMimeType(): string {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return '';
  }
  for (const mime of PREFERRED_MIME_TYPES) {
    try {
      if (MediaRecorder.isTypeSupported(mime)) return mime;
    } catch {
      // ignore
    }
  }
  return '';
}

function classifyError(err: unknown): MicError {
  if (err instanceof MicError) return err;
  const e = err as { name?: string; message?: string } | null;
  const name = e?.name ?? '';
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') {
    return new MicError(
      'permission-denied',
      'Microphone permission is off — no worries! You can type freely or tap any phrase domino instead.',
    );
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return new MicError(
      'no-device',
      'No microphone found on this device. Free-typing and phrase dominoes work identically!',
    );
  }
  if (name === 'NotReadableError' || name === 'TrackStartError') {
    return new MicError(
      'busy',
      'Another app is using the microphone right now. Type freely or tap a domino while it frees up.',
    );
  }
  return new MicError(
    'unknown',
    e?.message || 'Could not start the microphone — free-typing and dominoes carry the same conversation.',
  );
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const comma = result.indexOf(',');
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.onerror = () => reject(new Error('Failed to encode recorded audio.'));
    reader.readAsDataURL(blob);
  });
}

export class MicCapture {
  private stream: MediaStream | null = null;
  private recorder: MediaRecorder | null = null;
  private chunks: BlobPart[] = [];
  private startedAt = 0;
  private mimeType = 'audio/webm';
  private maxTimer: number | null = null;
  private rafId: number | null = null;
  private audioCtx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  private levelBuf: Uint8Array<ArrayBuffer> | null = null;
  private cancelled = false;
  private stopping = false;
  private stopPromise: Promise<MicRecording> | null = null;
  private resolveStop: ((r: MicRecording) => void) | null = null;
  private rejectStop: ((e: MicError) => void) | null = null;

  static isSupported(): boolean {
    return (
      typeof window !== 'undefined' &&
      typeof navigator !== 'undefined' &&
      !!navigator.mediaDevices?.getUserMedia &&
      typeof MediaRecorder !== 'undefined'
    );
  }

  get recording(): boolean {
    return this.recorder !== null && this.recorder.state === 'recording' && !this.stopping;
  }

  async start(opts: MicStartOptions = {}): Promise<void> {
    if (this.recording) return;
    if (!MicCapture.isSupported()) {
      throw new MicError(
        'unsupported',
        'Voice recording is not supported in this browser — free-typing and phrase dominoes work identically!',
      );
    }

    const maxSec = Math.max(1, Math.min(28, opts.maxDurationSec ?? 28));
    this.cleanup();
    this.cancelled = false;
    this.stopping = false;
    this.chunks = [];

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
    } catch (err) {
      throw classifyError(err);
    }

    this.stream = stream;
    const preferred = pickMimeType();
    let recorder: MediaRecorder;
    try {
      recorder = preferred
        ? new MediaRecorder(stream, { mimeType: preferred })
        : new MediaRecorder(stream);
    } catch {
      recorder = new MediaRecorder(stream);
    }

    this.mimeType = recorder.mimeType || preferred || 'audio/webm';
    this.recorder = recorder;
    this.startedAt = performance.now();

    // Optional live RMS meter for waveform bars
    if (opts.onLevel) {
      this.startMeter(stream, opts.onLevel);
    }

    this.stopPromise = new Promise<MicRecording>((resolve, reject) => {
      this.resolveStop = resolve;
      this.rejectStop = reject;
    });

    recorder.ondataavailable = (ev: BlobEvent) => {
      if (ev.data && ev.data.size > 0) this.chunks.push(ev.data);
    };

    recorder.onstop = async () => {
      const durationSec = Math.min(28, Math.max(0.1, (performance.now() - this.startedAt) / 1000));
      const chunks = this.chunks;
      const mimeType = this.mimeType;
      const wasCancelled = this.cancelled;
      const resolveStop = this.resolveStop;
      const rejectStop = this.rejectStop;
      this.cleanup();

      if (wasCancelled) {
        rejectStop?.(new MicError('aborted', 'Recording cancelled.'));
        return;
      }

      const blob = new Blob(chunks, { type: mimeType });
      if (blob.size < 128) {
        const err = new MicError('empty', 'Heard only silence — try holding the mic button a bit longer, or type freely.');
        opts.onError?.(err);
        rejectStop?.(err);
        return;
      }

      try {
        const audioBase64 = await blobToBase64(blob);
        const rec: MicRecording = {
          audioBase64,
          mimeType: blob.type || mimeType || 'audio/webm',
          durationSec: Math.round(durationSec * 100) / 100,
        };
        resolveStop?.(rec);
        if (this.autoStopped) {
          this.autoStopped = false;
          opts.onAutoStop?.(rec);
        }
      } catch (err) {
        const micErr = classifyError(err);
        opts.onError?.(micErr);
        rejectStop?.(micErr);
      }
    };

    recorder.onerror = () => {
      const err = new MicError('unknown', 'Microphone stopped unexpectedly — you can type freely or use dominoes.');
      opts.onError?.(err);
      this.rejectStop?.(err);
      this.cleanup();
    };

    recorder.start(150);

    this.maxTimer = window.setTimeout(() => {
      if (this.recording) {
        this.autoStopped = true;
        void this.stop().catch(() => {});
      }
    }, maxSec * 1000);
  }

  private autoStopped = false;

  async stop(): Promise<MicRecording> {
    if (!this.recorder || !this.stopPromise) {
      throw new MicError('aborted', 'No active recording.');
    }
    const promise = this.stopPromise;
    if (!this.stopping) {
      this.stopping = true;
      this.clearTimers();
      try {
        if (this.recorder.state !== 'inactive') {
          this.recorder.stop();
        }
      } catch {
        this.cleanup();
        throw new MicError('unknown', 'Could not finish recording.');
      }
    }
    return promise;
  }

  cancel(): void {
    this.cancelled = true;
    this.autoStopped = false;
    this.clearTimers();
    if (this.recorder && this.recorder.state !== 'inactive') {
      try {
        this.recorder.stop();
      } catch {
        this.cleanup();
      }
    } else {
      this.cleanup();
    }
  }

  private startMeter(stream: MediaStream, onLevel: (rms: number) => void): void {
    try {
      const AC =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      const ctx = new AC();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.65;
      source.connect(analyser);
      const buf = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
      this.audioCtx = ctx;
      this.sourceNode = source;
      this.analyser = analyser;
      this.levelBuf = buf;

      const tick = () => {
        if (!this.analyser || !this.levelBuf) return;
        this.analyser.getByteTimeDomainData(this.levelBuf);
        let sum = 0;
        for (let i = 0; i < this.levelBuf.length; i++) {
          const v = (this.levelBuf[i] - 128) / 128;
          sum += v * v;
        }
        const rms = Math.min(1, Math.sqrt(sum / this.levelBuf.length) * 3.2);
        onLevel(rms);
        this.rafId = requestAnimationFrame(tick);
      };
      this.rafId = requestAnimationFrame(tick);
    } catch {
      // Metering is decorative; recording still proceeds cleanly.
    }
  }

  private clearTimers(): void {
    if (this.maxTimer !== null) {
      clearTimeout(this.maxTimer);
      this.maxTimer = null;
    }
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private cleanup(): void {
    this.clearTimers();
    if (this.sourceNode) {
      try { this.sourceNode.disconnect(); } catch {}
      this.sourceNode = null;
    }
    if (this.analyser) {
      try { this.analyser.disconnect(); } catch {}
      this.analyser = null;
    }
    if (this.audioCtx) {
      try { void this.audioCtx.close(); } catch {}
      this.audioCtx = null;
    }
    if (this.stream) {
      for (const track of this.stream.getTracks()) {
        try { track.stop(); } catch {}
      }
      this.stream = null;
    }
    this.recorder = null;
    this.levelBuf = null;
    this.stopping = false;
    this.stopPromise = null;
    this.resolveStop = null;
    this.rejectStop = null;
  }
}
