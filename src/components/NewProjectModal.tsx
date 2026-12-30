import { useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import {
  DEFAULT_FRAME_RATE,
  DEFAULT_RESOLUTION,
  FRAME_RATE_PRESETS,
  RESOLUTION_PRESETS,
} from '../core/project/defaults';
import { useEditorStore } from '../stores/editorStore';

export function NewProjectModal() {
  const open = useEditorStore((s) => s.newProjectModalOpen);
  const setOpen = useEditorStore((s) => s.setNewProjectModalOpen);
  const createProject = useEditorStore((s) => s.createProject);
  const isDirty = useEditorStore((s) => s.isDirty);

  const [name, setName] = useState('Untitled Project');
  const [resolutionId, setResolutionId] = useState(RESOLUTION_PRESETS[0].id);
  const [frameRateLabel, setFrameRateLabel] = useState(DEFAULT_FRAME_RATE.label);
  const [sampleRate, setSampleRate] = useState<44100 | 48000 | 96000>(48000);

  if (!open) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const res =
      RESOLUTION_PRESETS.find((r) => r.id === resolutionId)?.resolution ?? DEFAULT_RESOLUTION;
    const fr =
      FRAME_RATE_PRESETS.find((f) => f.label === frameRateLabel) ?? DEFAULT_FRAME_RATE;

    createProject({
      name: name.trim() || 'Untitled Project',
      resolution: res,
      frameRate: fr,
      audioSampleRate: sampleRate,
    });
    setName('Untitled Project');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-project-title"
    >
      <div className="w-full max-w-md bg-[#14161B] border border-[#2C313C] rounded-lg shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#252932]">
          <h2 id="new-project-title" className="font-display text-[15px] font-semibold text-[#ECEDF0]">
            New Project
          </h2>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close"
            className="h-7 w-7 flex items-center justify-center rounded text-[#A1A7B3] hover:text-[#ECEDF0] hover:bg-[#232730]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {isDirty && (
            <p className="text-[12px] text-[#E5B567] bg-[#2B2214] border border-[#594420] rounded px-3 py-2">
              Current project has unsaved changes. Creating a new project will replace the active workspace.
            </p>
          )}

          <div className="space-y-1.5">
            <label htmlFor="bc-proj-name" className="block text-[12px] font-medium text-[#A1A7B3]">
              Project Name
            </label>
            <input
              id="bc-proj-name"
              type="text"
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Untitled Project"
              className="w-full h-9 px-3 rounded bg-[#0E0F12] border border-[#2C313C] text-[13px] text-[#ECEDF0] placeholder-[#6E7585] focus:border-[#3B82F6] focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="bc-proj-res" className="block text-[12px] font-medium text-[#A1A7B3]">
              Canvas Resolution
            </label>
            <select
              id="bc-proj-res"
              value={resolutionId}
              onChange={(e) => setResolutionId(e.target.value)}
              className="w-full h-9 px-2.5 rounded bg-[#0E0F12] border border-[#2C313C] text-[13px] text-[#ECEDF0] focus:border-[#3B82F6] focus:outline-none"
            >
              {RESOLUTION_PRESETS.map((preset) => (
                <option key={preset.id} value={preset.id}>
                  {preset.label}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="bc-proj-fps" className="block text-[12px] font-medium text-[#A1A7B3]">
                Frame Rate
              </label>
              <select
                id="bc-proj-fps"
                value={frameRateLabel}
                onChange={(e) => setFrameRateLabel(e.target.value)}
                className="w-full h-9 px-2.5 rounded bg-[#0E0F12] border border-[#2C313C] text-[13px] text-[#ECEDF0] tabular-nums focus:border-[#3B82F6] focus:outline-none"
              >
                {FRAME_RATE_PRESETS.map((fr) => (
                  <option key={fr.label} value={fr.label}>
                    {fr.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="bc-proj-audio" className="block text-[12px] font-medium text-[#A1A7B3]">
                Audio Sample Rate
              </label>
              <select
                id="bc-proj-audio"
                value={sampleRate}
                onChange={(e) => setSampleRate(Number(e.target.value) as 44100 | 48000 | 96000)}
                className="w-full h-9 px-2.5 rounded bg-[#0E0F12] border border-[#2C313C] text-[13px] text-[#ECEDF0] tabular-nums focus:border-[#3B82F6] focus:outline-none"
              >
                <option value={44100}>44.1 kHz</option>
                <option value={48000}>48 kHz</option>
                <option value={96000}>96 kHz</option>
              </select>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#252932]">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="h-8 px-3.5 rounded text-[12.5px] font-medium text-[#A1A7B3] hover:text-[#ECEDF0] hover:bg-[#232730] transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="h-8 px-4 rounded text-[12.5px] font-medium bg-[#3B82F6] text-white hover:bg-[#2563EB] transition-colors"
            >
              Create Project
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
