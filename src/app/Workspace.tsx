import { useEffect } from 'react';
import { BudgetModal } from '../components/BudgetModal';
import { NewProjectModal } from '../components/NewProjectModal';
import { ProjectHub } from '../components/ProjectHub';
import { RecoveryBanner } from '../components/RecoveryBanner';
import { SettingsModal } from '../components/SettingsModal';
import { ToastStack } from '../components/ToastStack';
import { TopBar } from '../components/TopBar';
import { computeTimelineDurationTicks } from '../core/timeline/operations';
import { InspectorPanel } from '../panels/InspectorPanel';
import { LeftPanel } from '../panels/LeftPanel';
import { PreviewMonitor } from '../panels/PreviewMonitor';
import { TimelinePanel } from '../panels/TimelinePanel';
import { useEditorStore } from '../stores/editorStore';
import { usePreferencesStore } from '../stores/preferencesStore';

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName.toLowerCase();
  return tag === 'input' || tag === 'textarea' || tag === 'select' || target.isContentEditable;
}

export function Workspace() {
  const currentView = useEditorStore((s) => s.currentView);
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
  const removeSelectedClips = useEditorStore((s) => s.removeSelectedClips);
  const copySelectedClips = useEditorStore((s) => s.copySelectedClips);
  const cutSelectedClips = useEditorStore((s) => s.cutSelectedClips);
  const pasteClipsAtPlayhead = useEditorStore((s) => s.pasteClipsAtPlayhead);
  const duplicateSelectedClips = useEditorStore((s) => s.duplicateSelectedClips);
  const splitClipAtPlayhead = useEditorStore((s) => s.splitClipAtPlayhead);

  const pauseOnWindowBlur = usePreferencesStore((s) => s.preferences.pauseOnWindowBlur);

  useEffect(() => {
    void checkRecovery();
  }, [checkRecovery]);

  useEffect(() => {
    if (!pauseOnWindowBlur) return;
    const onBlur = () => setIsPlaying(false);
    window.addEventListener('blur', onBlur);
    return () => window.removeEventListener('blur', onBlur);
  }, [pauseOnWindowBlur, setIsPlaying]);

  // Preserve Electron native application menu listener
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

      if (isEditableTarget(e.target) || currentView !== 'editor') return;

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
      if (mod && e.key.toLowerCase() === 'c') {
        e.preventDefault();
        copySelectedClips();
        return;
      }
      if (mod && e.key.toLowerCase() === 'x') {
        e.preventDefault();
        cutSelectedClips();
        return;
      }
      if (mod && e.key.toLowerCase() === 'v') {
        e.preventDefault();
        pasteClipsAtPlayhead();
        return;
      }
      if (mod && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        duplicateSelectedClips();
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        togglePlayPause();
        return;
      }
      if (e.key.toLowerCase() === 's' && !mod) {
        e.preventDefault();
        splitClipAtPlayhead();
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
        if (useEditorStore.getState().selectedClipIds.length > 0) {
          e.preventDefault();
          removeSelectedClips();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    currentView,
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
    removeSelectedClips,
    copySelectedClips,
    cutSelectedClips,
    pasteClipsAtPlayhead,
    duplicateSelectedClips,
    splitClipAtPlayhead,
  ]);

  if (currentView === 'hub') {
    return (
      <>
        <ProjectHub />
        <NewProjectModal />
        <SettingsModal />
        <BudgetModal />
        <ToastStack />
      </>
    );
  }

  return (
    <div className="h-screen w-screen overflow-hidden flex flex-col bg-[var(--bc-bg-base)] text-[var(--bc-text-primary)]">
      <TopBar />
      <RecoveryBanner />

      <main className="flex-1 min-h-0 flex overflow-hidden">
        <LeftPanel />
        <PreviewMonitor />
        <InspectorPanel />
      </main>

      <TimelinePanel />
      <NewProjectModal />
      <SettingsModal />
      <BudgetModal />
      <ToastStack />
    </div>
  );
}
