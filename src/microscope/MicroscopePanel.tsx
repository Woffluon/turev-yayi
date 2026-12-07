import { useCallback, useEffect, useRef } from 'react';
import { sceneTelemetry } from '../store/telemetry';
import { useAppStore } from '../store/useAppStore';
import { FourStepBar } from './FourStepBar';
import { pixelToDomainX, renderMicroscopeCanvas } from './renderer';
import './microscope.css';

export function MicroscopePanel() {
  const analysis = useAppStore((s) => s.analysis);
  const hideJoint = useAppStore((s) => s.isJointHidden());

  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const analysisRef = useRef(analysis);
  const hideJointRef = useRef(hideJoint);
  const hoverXRef = useRef<number | null>(null);
  const sizeRef = useRef<{ width: number; height: number; dpr: number }>({
    width: 0,
    height: 0,
    dpr: 1,
  });

  analysisRef.current = analysis;
  hideJointRef.current = hideJoint;

  const drawFrame = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const { width, height, dpr } = sizeRef.current;
    if (width <= 0 || height <= 0) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    renderMicroscopeCanvas(ctx, width, height, {
      analysis: analysisRef.current,
      telemetry: sceneTelemetry,
      hideJoint: hideJointRef.current,
      hoverX: hoverXRef.current,
      dpr,
    });
  }, []);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;

    const updateCanvasSize = (rectWidth: number, rectHeight: number): void => {
      const width = Math.max(0, Math.floor(rectWidth));
      const height = Math.max(0, Math.floor(rectHeight));
      const dpr = Math.max(1, window.devicePixelRatio || 1);

      sizeRef.current = { width, height, dpr };

      const targetW = Math.round(width * dpr);
      const targetH = Math.round(height * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      drawFrame();
    };

    const initialRect = wrap.getBoundingClientRect();
    updateCanvasSize(initialRect.width, initialRect.height);

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver((entries) => {
        const entry = entries[0];
        if (!entry) return;
        updateCanvasSize(entry.contentRect.width, entry.contentRect.height);
      });
      observer.observe(wrap);
    }

    let rafId = 0;
    const tick = (): void => {
      drawFrame();
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      observer?.disconnect();
    };
  }, [drawFrame]);

  useEffect(() => {
    drawFrame();
  }, [analysis, hideJoint, drawFrame]);

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>): void => {
    const rect = e.currentTarget.getBoundingClientRect();
    const localX = e.clientX - rect.left;
    hoverXRef.current = pixelToDomainX(localX, sizeRef.current.width);
  };

  const handlePointerLeave = (): void => {
    hoverXRef.current = null;
  };

  return (
    <section
      className="media-frame microscope-panel"
      aria-label="2B Eklem Mikroskobu ve f, f' Grafik Paneli"
    >
      <FourStepBar checklist={analysis.checklist} hideJoint={hideJoint} />
      <div className="microscope-canvas-wrap" ref={wrapRef}>
        <canvas
          ref={canvasRef}
          className="microscope-canvas"
          onPointerMove={handlePointerMove}
          onPointerLeave={handlePointerLeave}
          aria-label="1000x x = 0 Eklem Mikroskobu ile f(x) ve f'(x) grafikleri"
        />
      </div>
    </section>
  );
}
