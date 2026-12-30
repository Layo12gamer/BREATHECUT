import { useEffect, useRef, useState } from 'react';
import { Mic, Pause, Play, Square } from 'lucide-react';
import {
  listAudioInputDevices,
  RecorderEngine,
  type AudioInputDevice,
} from '../../engines/audio/RecorderEngine';
import { useEditorStore } from '../../stores/editorStore';

export function AudioRecorderPanel() {
  const importRecordedAudio = useEditorStore((s) => s.importRecordedAudio);
  const notify = useEditorStore((s) => s.notify);

  const recorderRef = useRef<RecorderEngine | null>(null);
  const [devices, setDevices] = useState<AudioInputDevice[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState('');
  const [monitor, setMonitor] = useState(false);
  const [fileName, setFileName] = useState('Grabación de voz');
  const [status, setStatus] = useState<'idle' | 'recording' | 'paused'>('idle');
  const [level, setLevel] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    recorderRef.current = new RecorderEngine();
    void listAudioInputDevices()
      .then((list) => {
        setDevices(list);
        if (list[0]) setSelectedDeviceId(list[0].deviceId);
      })
      .catch(() => {});
    return () => {
      recorderRef.current?.cancel();
    };
  }, []);

  useEffect(() => {
    if (status !== 'recording') return;
    const t = window.setInterval(() => setElapsedSec((s) => s + 0.1), 100);
    return () => window.clearInterval(t);
  }, [status]);

  const startRec = async () => {
    setError(null);
    try {
      await recorderRef.current?.start({
        deviceId: selectedDeviceId || undefined,
        monitor,
        onLevel: (l) => setLevel(l),
      });
      setElapsedSec(0);
      setStatus('recording');
      // Refresh labels once permission is granted
      void listAudioInputDevices().then(setDevices).catch(() => {});
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'No se pudo iniciar la grabación de audio.';
      setError(msg);
      notify('error', 'Micrófono no disponible', msg);
    }
  };

  const togglePause = () => {
    if (status === 'recording') {
      recorderRef.current?.pause();
      setStatus('paused');
    } else if (status === 'paused') {
      recorderRef.current?.resume();
      setStatus('recording');
    }
  };

  const stopAndInsert = async () => {
    try {
      const file = await recorderRef.current?.stop(fileName);
      setStatus('idle');
      setLevel(0);
      if (file) {
        await importRecordedAudio(file);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al guardar la grabación.');
      setStatus('idle');
    }
  };

  return (
    <div className="space-y-2.5 text-[11.5px]">
      <label className="block space-y-1">
        <span className="text-[11px] text-[var(--bc-text-muted)]">Nombre del recurso</span>
        <input
          type="text"
          value={fileName}
          disabled={status !== 'idle'}
          onChange={(e) => setFileName(e.target.value)}
          className="w-full h-7 px-2 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)] disabled:opacity-60"
        />
      </label>

      <label className="block space-y-1">
        <span className="text-[11px] text-[var(--bc-text-muted)]">Dispositivo de entrada</span>
        <select
          value={selectedDeviceId}
          disabled={status !== 'idle'}
          onChange={(e) => setSelectedDeviceId(e.target.value)}
          className="w-full h-7 px-2 rounded bg-[var(--bc-bg-input)] border border-[var(--bc-border)] disabled:opacity-60"
        >
          {devices.length === 0 ? (
            <option value="">Micrófono predeterminado del sistema</option>
          ) : (
            devices.map((d) => (
              <option key={d.deviceId} value={d.deviceId}>
                {d.label}
              </option>
            ))
          )}
        </select>
      </label>

      <label className="flex items-center justify-between text-[11px] text-[var(--bc-text-muted)] cursor-pointer">
        <span>Monitorizar entrada</span>
        <input
          type="checkbox"
          checked={monitor}
          onChange={(e) => {
            setMonitor(e.target.checked);
            recorderRef.current?.setMonitor(e.target.checked);
          }}
          className="accent-[var(--bc-accent)]"
        />
      </label>

      {/* Real-time VU level meter */}
      <div className="space-y-1">
        <div className="flex justify-between text-[10.5px] text-[var(--bc-text-muted)] tabular-nums">
          <span>Nivel de entrada</span>
          <span>{elapsedSec.toFixed(1)}s</span>
        </div>
        <div className="h-2 rounded-full bg-[var(--bc-bg-input)] border border-[var(--bc-border)] overflow-hidden">
          <div
            className="h-full transition-[width] duration-75"
            style={{
              width: `${Math.round(level * 100)}%`,
              backgroundColor: level > 0.85 ? '#EF4444' : level > 0.6 ? '#F59E0B' : '#10B981',
            }}
          />
        </div>
      </div>

      {error && (
        <p className="text-[11px] leading-snug" style={{ color: 'var(--bc-danger-text)' }}>
          {error}
        </p>
      )}

      <div className="flex items-center gap-1.5">
        {status === 'idle' ? (
          <button
            type="button"
            onClick={() => void startRec()}
            className="flex-1 h-8 flex items-center justify-center gap-1.5 rounded text-white text-[11.5px] font-medium"
            style={{ backgroundColor: '#DC2626' }}
          >
            <Mic className="w-3.5 h-3.5" />
            <span>Iniciar grabación</span>
          </button>
        ) : (
          <>
            <button
              type="button"
              onClick={togglePause}
              className="flex-1 h-8 flex items-center justify-center gap-1 rounded border border-[var(--bc-border-strong)] bg-[var(--bc-bg-elevated)] text-[11.5px]"
            >
              {status === 'recording' ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{status === 'recording' ? 'Pausar' : 'Reanudar'}</span>
            </button>
            <button
              type="button"
              onClick={() => void stopAndInsert()}
              className="flex-1 h-8 flex items-center justify-center gap-1 rounded text-[11.5px] font-medium"
              style={{ background: 'var(--bc-button-fill)', color: 'var(--bc-button-contrast)' }}
            >
              <Square className="w-3 h-3 fill-current" />
              <span>Guardar e insertar</span>
            </button>
          </>
        )}
      </div>
    </div>
  );
}
