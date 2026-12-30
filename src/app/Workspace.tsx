import { useEffect } from 'react';
import { NewProjectModal } from '../components/NewProjectModal';
import { RecoveryBanner } from '../components/RecoveryBanner';
import { ToastStack } from '../components/ToastStack';
import { TopBar } from '../components/TopBar';
import { computeTimelineDurationTicks } from '../core/timeline/operations';
import { InspectorPanel } from '../panels/InspectorPanel';
import { LeftPanel } from '../panels/LeftPanel';
import { PreviewMonitor } from '../panels/PreviewMonitor';
import { TimelinePanel } from '../panels/TimelinePanel';
import { useEditorStore } from '../stores/editorStore';

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName.toLowerCase();
  return tag === 'input' || tag === 'textarea' || tag === 'select' || target.isContentEditable;
}

export function Workspace() {
  const checkRecovery = useEditorStore((s) => s.checkRecovery);
  const undo = useEditorStore((s) => s.undo);
  const redo = useEditorStore((s) => s.redo);
  const saveProject = useEditorStore((s) => s.saveProject);
  const saveProjectAs = useEditorStore((s) => s.saveProjectAs);
  const openProject = useEditorStore((s) => s.openProject);
  const setNewProjectModalOpen = useEditorStore((s) => s.setNewProjectModalOpen);
  const importMediaFromDialog = useEditorStore((s) => s.importMediaFromDialog);
  const togglePlayPause = useEditorStore((s) => s.togglePlayPause);
  const stepPlayheadFrames = useEditorStore((s) => s.stepPlayheadFrames);
  const setPlayheadTicks = useEditorStore((s) => s.setPlayheadTicks);
  const setIsPlaying = useEditorStore((s) => s.setIsPlaying);
  const removeClip = useEditorStore((s) => s.removeClip);

  useEffect(() => {
    void checkRecovery();
  }, [checkRecovery]);

  useEffect(() => {
    const unsubscribe = window.breathecut?.app.onMenuAction((action) => {
      switch (action) {
        case 'new-project':
          setNewProjectModalOpen(true);
          break;
        case 'open-project':
          void openProject();
          break;
        case 'save-project':
          void saveProject();
          break;
        case 'save-project-as':
          void saveProjectAs();
          break;
        case 'import-media':
          void importMediaFromDialog();
          break;
        case 'undo':
          undo();
          break;
        case 'redo':
          redo();
          break;
        case 'toggle-playback':
          togglePlayPause();
          break;
        case 'go-start':
          setIsPlaying(false);
          setPlayheadTicks(0, true);
          break;
        case 'go-end': {
          setIsPlaying(false);
          const duration = computeTimelineDurationTicks(useEditorStore.getState().project.timeline);
          setPlayheadTicks(duration, true);
          break;
        }
      }
    });
    return () => unsubscribe?.();
  }, [
    importMediaFromDialog,
    openProject,
    redo,
    saveProject,
    saveProjectAs,
    setIsPlaying,
    setNewProjectModalOpen,
    setPlayheadTicks,
    togglePlayPause,
    undo,
  ]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;

      if (mod && e.key.toLowerCase() === 's') {
        e.preventDefault();
        void saveProject();
        return;
      }
      if (mod && e.key.toLowerCase() === 'o') {
        e.preventDefault();
        void openProject();
        return;
      }
      if (mod && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        setNewProjectModalOpen(true);
        return;
      }
      if (mod && e.key.toLowerCase() === 'i') {
        e.preventDefault();
        void importMediaFromDialog();
        return;
      }

      if (isEditableTarget(e.target)) return;

      if (mod && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        undo();
        return;
      }
      if ((mod && e.key.toLowerCase() === 'y') || (mod && e.shiftKey && e.key.toLowerCase() === 'z')) {
        e.preventDefault();
        redo();
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        togglePlayPause();
        return;
      }
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        stepPlayheadFrames(e.shiftKey ? -5 : -1);
        return;
      }
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        stepPlayheadFrames(e.shiftKey ? 5 : 1);
        return;
      }
      if (e.key === 'Home') {
        e.preventDefault();
        setIsPlaying(false);
        setPlayheadTicks(0, true);
        return;
      }
      if (e.key === 'End') {
        e.preventDefault();
        setIsPlaying(false);
        const duration = computeTimelineDurationTicks(useEditorStore.getState().project.timeline);
        setPlayheadTicks(duration, true);
        return;
      }
      if (e.key === 'Delete' || e.key === 'Backspace') {
        const selection = useEditorStore.getState().selection;
        if (selection.kind === 'clip') {
          e.preventDefault();
          removeClip(selection.clipId);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    undo,
    redo,
    saveProject,
    openProject,
    setNewProjectModalOpen,
    importMediaFromDialog,
    togglePlayPause,
    stepPlayheadFrames,
    setPlayheadTicks,
    setIsPlaying,
    removeClip,
  ]);

  return (
    <div className="h-screen w-screen overflow-hidden flex flex-col bg-[#0E0F12] text-[#ECEDF0]">
      <TopBar />
      <RecoveryBanner />

      <main className="flex-1 min-h-0 flex overflow-hidden">
        <LeftPanel />
        <PreviewMonitor />
        <InspectorPanel />
      </main>

      <TimelinePanel />
      <NewProjectModal />
      <ToastStack />
    </div>
  );
}
