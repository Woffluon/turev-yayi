import { useEffect } from 'react';
import { useAppStore } from '../store/useAppStore';
import type { AppTab, SimulationPhase } from '../types/contracts';

export interface HotkeyActions {
  simulationPhase: SimulationPhase;
  canStartSimulation: boolean;
  startSimulation: () => void;
  resetSimulation: () => void;
  setActiveTab: (tab: AppTab) => void;
  cycleCameraPreset: () => void;
  toggleMuted: () => void;
}

export interface HotkeyKeyboardEvent {
  key: string;
  code: string;
  repeat: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  target: EventTarget | null;
  preventDefault: () => void;
}

interface EditableCandidate {
  tagName?: string;
  isContentEditable?: boolean;
  getAttribute?: (name: string) => string | null;
  closest?: (selector: string) => unknown;
}

export function isEditableTarget(target: EventTarget | null): boolean {
  if (!target || typeof target !== 'object') {
    return false;
  }

  const candidate = target as EditableCandidate;
  const tag = typeof candidate.tagName === 'string' ? candidate.tagName.toUpperCase() : '';
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
    return true;
  }

  if (candidate.isContentEditable === true) {
    return true;
  }

  if (typeof candidate.getAttribute === 'function') {
    const attr = candidate.getAttribute('contenteditable');
    if (attr !== null && attr !== 'false') {
      return true;
    }
  }

  if (typeof candidate.closest === 'function' && candidate.closest('[contenteditable="true"]')) {
    return true;
  }

  return false;
}

export function handleHotkeyKeyDown(
  event: HotkeyKeyboardEvent,
  actions: HotkeyActions,
  activeElement?: EventTarget | null
): boolean {
  if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) {
    return false;
  }

  if (isEditableTarget(event.target) || isEditableTarget(activeElement ?? null)) {
    return false;
  }

  if (event.code === 'Space' || event.key === ' ') {
    if (actions.simulationPhase === 'idle') {
      if (!actions.canStartSimulation) {
        return false;
      }
      event.preventDefault();
      actions.startSimulation();
      return true;
    }

    event.preventDefault();
    actions.resetSimulation();
    return true;
  }

  const lower = event.key.toLowerCase();

  if (lower === 'r') {
    event.preventDefault();
    actions.resetSimulation();
    return true;
  }

  if (event.key === '1') {
    event.preventDefault();
    actions.setActiveTab('kesif');
    return true;
  }

  if (event.key === '2') {
    event.preventDefault();
    actions.setActiveTab('ayt');
    return true;
  }

  if (event.key === '3') {
    event.preventDefault();
    actions.setActiveTab('tahmin');
    return true;
  }

  if (lower === 'c') {
    event.preventDefault();
    actions.cycleCameraPreset();
    return true;
  }

  if (lower === 'm') {
    event.preventDefault();
    actions.toggleMuted();
    return true;
  }

  return false;
}

export function useHotkeys(): void {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      const state = useAppStore.getState();
      const hasValidAnalysis = state.analysis.valid && state.errorMessage === null;
      const canStart =
        state.activeTab === 'tahmin' && state.prediction.enabled
          ? state.prediction.predictedContinuous !== null &&
            state.prediction.predictedDifferentiable !== null &&
            hasValidAnalysis
          : hasValidAnalysis;

      handleHotkeyKeyDown(
        event,
        {
          simulationPhase: state.simulationPhase,
          canStartSimulation: canStart,
          startSimulation:
            state.activeTab === 'ayt' ? state.testAytSolution : state.startSimulation,
          resetSimulation: state.resetSimulation,
          setActiveTab: state.setActiveTab,
          cycleCameraPreset: state.cycleCameraPreset,
          toggleMuted: state.toggleMuted,
        },
        document.activeElement
      );
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);
}
