export interface AudioInputDevice {
  readonly deviceId: string;
  readonly label: string;
}

export async function listAudioInputDevices(): Promise<AudioInputDevice[]> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.enumerateDevices) {
    return [];
  }
  const devices = await navigator.mediaDevices.enumerateDevices();
  return devices
    .filter((d) => d.kind === 'audioinput')
    .map((d, idx) => ({
      deviceId: d.deviceId,
      label: d.label || `Micrófono ${idx + 1}`,
    }));
}

export class RecorderEngine {
  private mediaStream: MediaStream | null = null;
  private recorder: MediaRecorder | null = null;
  private chunks: Blob[] = [];
  private audioCtx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private monitorGain: GainNode | null = null;
  private levelRaf = 0;

  async start(options: {
    deviceId?: string;
    monitor: boolean;
    onLevel: (level01: number) => void;
  }): Promise<void> {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      throw new Error('Tu entorno no permite acceder al micrófono (getUserMedia no disponible).');
    }
    this.stopStreamOnly();

    const stream = await navigator.mediaDevices.getUserMedia({
      audio: options.deviceId ? { deviceId: { exact: options.deviceId } } : true,
      video: false,
    });
    this.mediaStream = stream;

    // Live VU meter + optional monitor
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (AudioCtx) {
      this.audioCtx = new AudioCtx();
      const source = this.audioCtx.createMediaStreamSource(stream);
      this.analyser = this.audioCtx.createAnalyser();
      this.analyser.fftSize = 256;
      source.connect(this.analyser);

      this.monitorGain = this.audioCtx.createGain();
      this.monitorGain.gain.value = options.monitor ? 0.5 : 0;
      source.connect(this.monitorGain);
      this.monitorGain.connect(this.audioCtx.destination);

      const data = new Uint8Array(this.analyser.frequencyBinCount);
      const tick = () => {
        if (!this.analyser) return;
        this.analyser.getByteTimeDomainData(data);
        let peak = 0;
        for (let i = 0; i < data.length; i++) {
          const v = Math.abs((data[i] - 128) / 128);
          if (v > peak) peak = v;
        }
        options.onLevel(Math.min(1, peak * 1.4));
        this.levelRaf = window.requestAnimationFrame(tick);
      };
      this.levelRaf = window.requestAnimationFrame(tick);
    }

    const preferredTypes = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus'];
    const mimeType = preferredTypes.find((t) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(t));
    this.chunks = [];
    this.recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
    this.recorder.ondataavailable = (ev) => {
      if (ev.data.size > 0) this.chunks.push(ev.data);
    };
    this.recorder.start(100);
  }

  setMonitor(enabled: boolean): void {
    if (this.monitorGain && this.audioCtx) {
      this.monitorGain.gain.setTargetAtTime(enabled ? 0.5 : 0, this.audioCtx.currentTime, 0.02);
    }
  }

  pause(): void {
    if (this.recorder && this.recorder.state === 'recording') {
      this.recorder.pause();
    }
  }

  resume(): void {
    if (this.recorder && this.recorder.state === 'paused') {
      this.recorder.resume();
    }
  }

  async stop(fileNameBase: string): Promise<File> {
    const rec = this.recorder;
    if (!rec) {
      throw new Error('No hay ninguna grabación activa.');
    }
    const blob = await new Promise<Blob>((resolve) => {
      rec.onstop = () => {
        const mime = rec.mimeType || 'audio/webm';
        resolve(new Blob(this.chunks, { type: mime }));
      };
      rec.stop();
    });
    this.stopStreamOnly();
    const safeName = fileNameBase.trim().replace(/[^a-zA-Z0-9áéíóúÁÉÍÓÚñÑ_\-\s]/g, '') || `Grabación_${Date.now()}`;
    const ext = blob.type.includes('ogg') ? 'ogg' : 'webm';
    return new File([blob], `${safeName}.${ext}`, { type: blob.type });
  }

  cancel(): void {
    if (this.recorder && this.recorder.state !== 'inactive') {
      try {
        this.recorder.stop();
      } catch {
        // Ignore
      }
    }
    this.stopStreamOnly();
  }

  private stopStreamOnly(): void {
    if (this.levelRaf) {
      window.cancelAnimationFrame(this.levelRaf);
      this.levelRaf = 0;
    }
    this.mediaStream?.getTracks().forEach((t) => t.stop());
    this.mediaStream = null;
    if (this.audioCtx) {
      void this.audioCtx.close().catch(() => {});
      this.audioCtx = null;
    }
    this.analyser = null;
    this.monitorGain = null;
    this.recorder = null;
  }
}
