import { useEffect } from 'react';
import { BudgetModal } from '../components/BudgetModal';
import { EditorContextMenu } from '../components/EditorContextMenu';
import { ExportModal } from '../components/ExportModal';
import { NewProjectModal } from '../components/NewProjectModal';
import { ProjectHub } from '../components/ProjectHub';
import { SettingsModal } from '../components/SettingsModal';
import { ToastStack } from '../components/ToastStack';
import { TopBar } from '../components/TopBar';
import { InteractiveHelpDrawer } from '../components/help/InteractiveHelp';
import { TemplateWizardModal } from '../components/templates/TemplateWizardModal';
import { AnimationSequencerModal } from '../components/tools/AnimationSequencerModal';
import { AudioSeparatorModal } from '../components/tools/AudioSeparatorModal';
import { CreditsDesignerModal } from '../components/tools/CreditsDesignerModal';
import { EndSequenceDesignerModal } from '../components/tools/EndSequenceDesignerModal';
import { NodeEditorModal } from '../components/tools/NodeEditorModal';
import { TextToSpeechModal } from '../components/tools/TextToSpeechModal';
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
  const createSectionFromSelection = useEditorStore((s) => s.createSectionFromSelection);
  const removeSectionById = useEditorStore((s) => s.removeSectionById);
  const setPreviewEditMode = useEditorStore((s) => s.setPreviewEditMode);

  const timelineMode = useEditorStore((s) => s.timelineMode);
  const timelineHeightPx = useEditorStore((s) => s.timelineHeightPx);
  const setTimelineHeightPx = useEditorStore((s) => s.setTimelineHeightPx);
  const previewDetached = useEditorStore((s) => s.previewDetached);
  const previewWindowMode = useEditorStore((s) => s.previewWindowMode);

  const pauseOnWindowBlur = usePreferencesStore((s) => s.preferences.pauseOnWindowBlur);

  const startTimelineResize = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    const startY = e.clientY;
    const startHeight = timelineHeightPx;
    const onMove = (ev: PointerEvent) => {
      const next = Math.max(150, Math.min(window.innerHeight - 160, startHeight + (startY - ev.clientY)));
      setTimelineHeightPx(next);
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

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
          const duration = computeTimelineDurationTicks(useEditorStore.getState().getActiveTimeline());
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
      if (mod && e.key.toLowerCase() === 'g' && !e.shiftKey) {
        e.preventDefault();
        const st = useEditorStore.getState();
        if (st.selectedClipIds.length > 0) {
          const accentHex =
            usePreferencesStore.getState().preferences.accentCustomPrimary || '#2563EB';
          createSectionFromSelection(
            `Grupo ${(st.getActiveTimeline().sections?.length ?? 0) + 1}`,
            accentHex
          );
        }
        return;
      }
      if (mod && e.key.toLowerCase() === 'g' && e.shiftKey) {
        e.preventDefault();
        const st = useEditorStore.getState();
        const firstClip = st.getActiveTimeline().items.find((i) => i.id === st.selectedClipIds[0]);
        if (firstClip?.sectionId) {
          removeSectionById(firstClip.sectionId);
        }
        return;
      }
      if (mod && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        const st = useEditorStore.getState();
        if (st.selectedClipIds.length > 0) {
          setPreviewEditMode(st.previewEditMode === 'crop' ? 'transform' : 'crop');
        }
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
        const duration = computeTimelineDurationTicks(useEditorStore.getState().getActiveTimeline());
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
    createSectionFromSelection,
    removeSectionById,
    setPreviewEditMode,
  ]);

  if (currentView === 'hub') {
    return (
      <>
        <ProjectHub />
        <NewProjectModal />
        <TemplateWizardModal />
        <SettingsModal />
        <BudgetModal />
        <ToastStack />
      </>
    );
  }

  const isTimelineMax = timelineMode === 'maximized';
  const showDetachedOverlay = previewDetached || previewWindowMode === 'fullscreen';

  return (
    <div className="h-screen w-screen overflow-hidden flex flex-col bc-ambient-surface text-[var(--bc-text-primary)]">
      <TopBar />

      {!isTimelineMax && (
        <main className="flex-1 min-h-0 flex overflow-hidden">
          <LeftPanel />
          {!showDetachedOverlay && <PreviewMonitor />}
          <InspectorPanel />
        </main>
      )}

      {!isTimelineMax && (
        <div
          role="separator"
          aria-orientation="horizontal"
          aria-label="Redimensionar altura de la línea de tiempo"
          onPointerDown={startTimelineResize}
          title="Arrastra arriba o abajo para ajustar la altura de la línea de tiempo"
          className="h-1.5 shrink-0 cursor-ns-resize bg-[var(--bc-bg-base)] border-y border-[var(--bc-border-subtle)] hover:bg-[var(--bc-accent)]/50 transition-colors flex items-center justify-center group"
        >
          <span className="w-12 h-0.5 rounded-full bg-[var(--bc-border-strong)] group-hover:bg-[var(--bc-accent)]" />
        </div>
      )}

      <TimelinePanel />
      {showDetachedOverlay && <PreviewMonitor />}
      <InteractiveHelpDrawer />
      <NewProjectModal />
      <TemplateWizardModal />
      <TextToSpeechModal />
      <AudioSeparatorModal />
      <NodeEditorModal />
      <CreditsDesignerModal />
      <EndSequenceDesignerModal />
      <AnimationSequencerModal />
      <SettingsModal />
      <BudgetModal />
      <ExportModal />
      <EditorContextMenu />
      <ToastStack />
    </div>
  );
}
