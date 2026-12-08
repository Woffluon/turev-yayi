import { useEffect, useRef, useState } from 'react';
import { TRAIN_MAX_SPEED_KMH, speedUnitsToKmh } from '../scene/contracts';
import { QUALITY_PROFILES, TRAIN_ARCHETYPE_META } from '../scene/quality';
import { sceneTelemetry } from '../store/telemetry';
import { useAppStore } from '../store/useAppStore';
import type { QualityMode, SimulationPhase, TrainArchetype } from '../types/contracts';
import './ui.css';

const TRAIN_ARCHETYPES: readonly TrainArchetype[] = [
  'steam_br86',
  'diesel_f4nv',
  'commuter_kiha40',
];

const QUALITY_MODES: readonly { id: QualityMode; label: string; title: string }[] = [
  { id: 'auto', label: 'Oto', title: 'Donanıma göre otomatik kalite kademesi' },
  { id: 'faz1', label: 'Faz 1', title: 'FATİH Faz 1 — Temel / Akıcı' },
  { id: 'faz2', label: 'Faz 2', title: 'FATİH Faz 2 — Dengeli' },
  { id: 'faz3_4', label: 'Faz 3-4', title: 'FATİH Faz 3-4 / PC — Tam PBR' },
];

const PHASE_LABELS: Record<SimulationPhase, string> = {
  idle: 'Hazır',
  running: 'Sürüş',
  slowmo_kink: '0.25× Ağır Çekim',
  crashed: 'Kopma / Savrulma',
  finished: 'Tamamlandı',
};

function formatTelemetryValue(value: number): string {
  if (!Number.isFinite(value)) return 'Tanımsız';
  return value.toFixed(2);
}

function SettingsGearIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="3.2" stroke="currentColor" strokeWidth="1.8" />
      <path
        d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.08a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.08a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function StageOverlayHud() {
  const [settingsOpen, setSettingsOpen] = useState(false);

  const trainArchetype = useAppStore((s) => s.trainArchetype);
  const qualityMode = useAppStore((s) => s.qualityMode);
  const effectiveTier = useAppStore((s) => s.effectiveTier);
  const showFps = useAppStore((s) => s.showFps);
  const setTrainArchetype = useAppStore((s) => s.setTrainArchetype);
  const setQualityMode = useAppStore((s) => s.setQualityMode);
  const toggleShowFps = useAppStore((s) => s.toggleShowFps);
  const hideTelemetry = useAppStore(
    (s) =>
      (s.activeTab === 'ayt' && !s.aytState.tested) ||
      (s.activeTab === 'tahmin' && s.prediction.enabled && !s.prediction.revealed)
  );

  const settingsWrapRef = useRef<HTMLDivElement>(null);
  const phaseRef = useRef<HTMLSpanElement>(null);
  const speedRef = useRef<HTMLSpanElement>(null);
  const xRef = useRef<HTMLSpanElement>(null);
  const yRef = useRef<HTMLSpanElement>(null);
  const dyRef = useRef<HTMLSpanElement>(null);
  const fpsRef = useRef<HTMLSpanElement>(null);
  const barRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!settingsOpen) return;

    const handlePointerDown = (event: PointerEvent): void => {
      const wrap = settingsWrapRef.current;
      if (wrap && event.target instanceof Node && !wrap.contains(event.target)) {
        setSettingsOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        setSettingsOpen(false);
      }
    };

    window.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [settingsOpen]);

  useEffect(() => {
    let rafId = 0;
    let lastPhase = '';
    let lastSpeedText = '';
    let lastXText = '';
    let lastYText = '';
    let lastDyText = '';
    let lastFpsText = '';
    let lastBarScale = '';

    const tick = (): void => {
      const nextPhase = PHASE_LABELS[sceneTelemetry.phase] ?? 'Hazır';
      if (phaseRef.current && nextPhase !== lastPhase) {
        phaseRef.current.textContent = nextPhase;
        lastPhase = nextPhase;
      }

      const kmh = speedUnitsToKmh(sceneTelemetry.speed);
      const nextSpeedText = `${kmh} km/s`;
      if (speedRef.current && nextSpeedText !== lastSpeedText) {
        speedRef.current.textContent = nextSpeedText;
        lastSpeedText = nextSpeedText;
      }

      const nextXText = formatTelemetryValue(sceneTelemetry.x);
      if (xRef.current && nextXText !== lastXText) {
        xRef.current.textContent = nextXText;
        lastXText = nextXText;
      }

      const maskJoint = hideTelemetry && Math.abs(sceneTelemetry.x) <= 0.8;
      const nextYText = maskJoint ? 'Gizli' : formatTelemetryValue(sceneTelemetry.y);
      if (yRef.current && nextYText !== lastYText) {
        yRef.current.textContent = nextYText;
        lastYText = nextYText;
      }

      const nextDyText = maskJoint ? 'Gizli' : formatTelemetryValue(sceneTelemetry.dy);
      if (dyRef.current && nextDyText !== lastDyText) {
        dyRef.current.textContent = nextDyText;
        lastDyText = nextDyText;
      }

      if (showFps && fpsRef.current) {
        const rawFps = sceneTelemetry.effectiveFps;
        const roundedFps =
          typeof rawFps === 'number' && Number.isFinite(rawFps)
            ? Math.max(0, Math.round(rawFps))
            : 60;
        const nextFpsText = `${roundedFps} FPS`;
        if (nextFpsText !== lastFpsText) {
          fpsRef.current.textContent = nextFpsText;
          lastFpsText = nextFpsText;
        }
      }

      const rawThrottle = sceneTelemetry.throttle;
      const ratio =
        typeof rawThrottle === 'number' && Number.isFinite(rawThrottle) && rawThrottle > 0
          ? Math.min(1, Math.max(0, rawThrottle))
          : Math.min(1, kmh / TRAIN_MAX_SPEED_KMH);
      const nextBarScale = `scaleX(${ratio.toFixed(3)})`;
      if (barRef.current && nextBarScale !== lastBarScale) {
        barRef.current.style.transform = nextBarScale;
        lastBarScale = nextBarScale;
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [hideTelemetry, showFps]);

  const activeTierLabel = QUALITY_PROFILES[effectiveTier].shortLabel;

  return (
    <div className="stage-hud-overlay">
      <div className="stage-hud-top stage-hud-top-minimal">
        <div ref={settingsWrapRef} className="stage-settings-anchor">
          {showFps && (
            <span ref={fpsRef} className="stage-hud-fps-chip tabular-nums" aria-live="off">
              60 FPS
            </span>
          )}

          <button
            type="button"
            className={settingsOpen ? 'stage-settings-trigger is-open' : 'stage-settings-trigger'}
            aria-label="Sahne Ayarları"
            aria-expanded={settingsOpen}
            aria-haspopup="dialog"
            title="Sahne Ayarları (Lokomotif, FATİH Kalite, FPS)"
            onClick={() => setSettingsOpen((prev) => !prev)}
          >
            <SettingsGearIcon />
          </button>

          {settingsOpen && (
            <div
              className="stage-settings-popover"
              role="dialog"
              aria-label="Sahne Ayarları"
            >
              <div className="stage-settings-header">
                <span className="stage-settings-title">Sahne Ayarları</span>
                <span className="stage-settings-tier-note">{activeTierLabel}</span>
              </div>

              <div className="stage-settings-section">
                <span className="stage-settings-label">Lokomotif</span>
                <div className="stage-hud-pill-group" role="group" aria-label="Lokomotif Seçimi">
                  {TRAIN_ARCHETYPES.map((archetypeId) => {
                    const meta = TRAIN_ARCHETYPE_META[archetypeId];
                    const isSelected = trainArchetype === archetypeId;
                    return (
                      <button
                        key={archetypeId}
                        type="button"
                        aria-pressed={isSelected}
                        title={meta.label}
                        className={isSelected ? 'stage-hud-pill-btn is-active' : 'stage-hud-pill-btn'}
                        onClick={() => setTrainArchetype(archetypeId)}
                      >
                        {meta.shortLabel}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="stage-settings-section">
                <span className="stage-settings-label">FATİH Performans Kademesi</span>
                <div className="stage-hud-pill-group" role="group" aria-label="Performans Kademesi">
                  {QUALITY_MODES.map((item) => {
                    const isSelected = qualityMode === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        aria-pressed={isSelected}
                        title={item.title}
                        className={
                          isSelected
                            ? 'stage-hud-pill-btn is-active is-quality'
                            : 'stage-hud-pill-btn'
                        }
                        onClick={() => setQualityMode(item.id)}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="stage-settings-row">
                <span className="stage-settings-label">FPS Göstergesi</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={showFps}
                  aria-label="FPS Göstergesi"
                  className={showFps ? 'btn-chip snap-toggle is-active' : 'btn-chip snap-toggle'}
                  onClick={toggleShowFps}
                >
                  <span className="switch-dot" aria-hidden="true" />
                  <span>{showFps ? 'Açık' : 'Kapalı'}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="stage-hud-bottom">
        <div className="stage-hud-telemetry-card" aria-live="off">
          <div className="stage-hud-telemetry-row">
            <span ref={phaseRef} className="stage-hud-phase">
              Hazır
            </span>
            <span className="stage-hud-sep" aria-hidden="true">
              |
            </span>
            <span ref={speedRef} className="stage-hud-speed tabular-nums">
              0 km/s
            </span>
            <span className="stage-hud-sep" aria-hidden="true">
              |
            </span>
            <span className="tabular-nums">
              <strong>x:</strong> <span ref={xRef}>-6.00</span>
            </span>
            <span className="stage-hud-sep" aria-hidden="true">
              |
            </span>
            <span className="tabular-nums">
              <strong>f(x):</strong> <span ref={yRef}>0.00</span>
            </span>
            <span className="stage-hud-sep" aria-hidden="true">
              |
            </span>
            <span className="tabular-nums">
              <strong>f′(x):</strong> <span ref={dyRef}>0.00</span>
            </span>
          </div>
          <div className="stage-hud-throttle-track" aria-hidden="true">
            <div ref={barRef} className="stage-hud-throttle-fill" />
          </div>
        </div>
      </div>
    </div>
  );
}
