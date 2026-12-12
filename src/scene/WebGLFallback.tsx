import { Component, useMemo, type ErrorInfo, type ReactNode } from 'react';

export interface SilentErrorBoundaryProps {
  fallback: ReactNode;
  children: ReactNode;
  onError?: (error: Error) => void;
}

interface SilentErrorBoundaryState {
  hasError: boolean;
}

/**
 * GLB veya HDRI yükleme hatalarında sahneyi kırmadan prosedürel yedeğe geçer.
 */
export class SilentErrorBoundary extends Component<
  SilentErrorBoundaryProps,
  SilentErrorBoundaryState
> {
  override state: SilentErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): SilentErrorBoundaryState {
    return { hasError: true };
  }

  override componentDidCatch(error: Error, _info: ErrorInfo): void {
    this.props.onError?.(error);
  }

  override render(): ReactNode {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

export function isWebGLAvailable(): boolean {
  if (typeof document === 'undefined') return false;
  let gl: WebGL2RenderingContext | WebGLRenderingContext | null = null;
  try {
    const canvas = document.createElement('canvas');
    gl =
      (canvas.getContext('webgl2') as WebGL2RenderingContext | null) ??
      (canvas.getContext('webgl') as WebGLRenderingContext | null) ??
      (canvas.getContext('experimental-webgl') as WebGLRenderingContext | null);
    return Boolean(gl);
  } catch {
    return false;
  } finally {
    if (gl) {
      try {
        gl.getExtension('WEBGL_lose_context')?.loseContext();
      } catch {
        // Bağlam temizliği opsiyonel
      }
    }
  }
}

export interface WebGLFallbackCardProps {
  reason: 'unsupported' | 'context_lost' | 'runtime_error';
  onRetry?: () => void;
}

export function WebGLFallbackCard({ reason, onRetry }: WebGLFallbackCardProps) {
  const title =
    reason === 'context_lost'
      ? '3B WebGL Bağlamı Geçici Olarak Kaybedildi'
      : reason === 'unsupported'
        ? '3B WebGL Bu Tarayıcıda Kullanılamıyor'
        : '3B Sahne Başlatılamadı';

  const detail =
    reason === 'context_lost'
      ? 'Donanım hızlandırma bağlamı sıfırlandı. Sağ paneldeki 2B 1000× Eklem Mikroskobu ve 4 Adımlı Doğrulama kesintisiz çalışmaya devam ediyor.'
      : '3B görüntüleme devre dışı; sağ paneldeki 2B 1000× Eklem Mikroskobu, f(x)/f′(x) grafikleri ve 4 Adımlı Doğrulama tam işlevseldir.';

  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 'var(--space-6)',
        background: 'var(--surface-blue-atmosphere)',
      }}
    >
      <div
        style={{
          maxWidth: '420px',
          padding: 'var(--space-6)',
          borderRadius: 'var(--radius-lozenge)',
          background: 'var(--color-canvas)',
          border: '1px solid var(--color-edge)',
          boxShadow: 'var(--shadow-lozenge)',
          display: 'flex',
          flexDirection: 'column',
          gap: 'var(--space-3)',
        }}
      >
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 'var(--space-2)',
            fontSize: 'var(--text-meta)',
            fontWeight: 600,
            color: 'var(--color-headline-accent)',
          }}
        >
          <span>2B Mikroskop Modu Aktif</span>
        </div>
        <h2
          style={{
            margin: 0,
            fontSize: 'var(--text-card-title)',
            lineHeight: 'var(--lh-card-title)',
            fontWeight: 600,
            color: 'var(--color-ink)',
          }}
        >
          {title}
        </h2>
        <p
          style={{
            margin: 0,
            fontSize: 'var(--text-body-sm)',
            lineHeight: 'var(--lh-body-sm)',
            color: 'var(--color-muted)',
          }}
        >
          {detail}
        </p>
        {onRetry ? (
          <div>
            <button type="button" className="btn-chip" onClick={onRetry}>
              3B Sahneyi Yeniden Dene
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}

export interface WebGLSceneGuardProps {
  contextLost: boolean;
  onRetry: () => void;
  children: ReactNode;
}

interface WebGLBoundaryState {
  hasError: boolean;
}

class SceneRenderErrorBoundary extends Component<
  { onReset: () => void; children: ReactNode },
  WebGLBoundaryState
> {
  override state: WebGLBoundaryState = { hasError: false };

  static getDerivedStateFromError(): WebGLBoundaryState {
    return { hasError: true };
  }

  override render(): ReactNode {
    if (this.state.hasError) {
      return (
        <WebGLFallbackCard
          reason="runtime_error"
          onRetry={() => {
            this.setState({ hasError: false });
            this.props.onReset();
          }}
        />
      );
    }
    return this.props.children;
  }
}

export function WebGLFallback({ contextLost, onRetry, children }: WebGLSceneGuardProps) {
  const webglSupported = useMemo(
    () => (typeof window === 'undefined' ? true : isWebGLAvailable()),
    []
  );

  if (!webglSupported) {
    return <WebGLFallbackCard reason="unsupported" />;
  }
  if (contextLost) {
    return <WebGLFallbackCard reason="context_lost" onRetry={onRetry} />;
  }
  return <SceneRenderErrorBoundary onReset={onRetry}>{children}</SceneRenderErrorBoundary>;
}
