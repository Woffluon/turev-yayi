import { useAppStore } from '../store/useAppStore';
import type { AppTab, CameraPreset } from '../types/contracts';

const TAB_ITEMS: readonly { id: AppTab; label: string }[] = [
  { id: 'kesif', label: '1 Keşif' },
  { id: 'ayt', label: '2 AYT Hesapla' },
  { id: 'tahmin', label: '3 Tahmin & Denklem' },
];

const CAMERA_LABELS: Record<CameraPreset, string> = {
  side: 'Yan',
  iso: '3B',
  fpv: 'İç',
};

function CameraIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <rect
        x="1.5"
        y="4"
        width="9"
        height="8"
        rx="1.5"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <path
        d="M10.5 6.8L14.5 4.8V11.2L10.5 9.2"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function SoundIcon({ muted }: { muted: boolean }) {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d="M2.5 6H5.2L8.8 3V13L5.2 10H2.5V6Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      {muted ? (
        <path
          d="M11.2 5.8L14.2 10.2M14.2 5.8L11.2 10.2"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      ) : (
        <path
          d="M11.2 5.5C12.1 6.2 12.6 7.1 12.6 8C12.6 8.9 12.1 9.8 11.2 10.5M13 3.8C14.3 4.9 15 6.4 15 8C15 9.6 14.3 11.1 13 12.2"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}

export function TopBar() {
  const activeTab = useAppStore((s) => s.activeTab);
  const cameraPreset = useAppStore((s) => s.cameraPreset);
  const muted = useAppStore((s) => s.muted);
  const setActiveTab = useAppStore((s) => s.setActiveTab);
  const cycleCameraPreset = useAppStore((s) => s.cycleCameraPreset);
  const toggleMuted = useAppStore((s) => s.toggleMuted);

  return (
    <header className="app-header topbar">
      <div className="topbar-brand">
        <img
          src="/brand/logo-mark.svg"
          alt=""
          width={32}
          height={32}
          className="topbar-logo"
        />
        <span className="topbar-title">Türev Yayı</span>
      </div>

      <nav className="segmented-tabs topbar-tabs" role="tablist" aria-label="Çalışma Modları">
        {TAB_ITEMS.map((item) => {
          const isSelected = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              className={isSelected ? 'segmented-tab is-active' : 'segmented-tab'}
              onClick={() => setActiveTab(item.id)}
            >
              {item.label}
            </button>
          );
        })}
      </nav>

      <div className="topbar-actions">
        <button
          type="button"
          className="btn-chip topbar-action-btn"
          onClick={cycleCameraPreset}
          title="Kamera açısını değiştir (C)"
          aria-label={`Kamera: ${CAMERA_LABELS[cameraPreset]}`}
        >
          <CameraIcon />
          <span className="tabular-nums">{CAMERA_LABELS[cameraPreset]}</span>
        </button>

        <button
          type="button"
          className={muted ? 'btn-chip topbar-action-btn' : 'btn-chip topbar-action-btn is-sound-on'}
          onClick={toggleMuted}
          aria-pressed={!muted}
          title="Sesi aç veya kapat (M)"
          aria-label={muted ? 'Ses Kapalı' : 'Ses Açık'}
        >
          <SoundIcon muted={muted} />
          <span>{muted ? 'Kapalı' : 'Açık'}</span>
        </button>
      </div>
    </header>
  );
}
