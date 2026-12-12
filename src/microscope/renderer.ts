import type {
  LimitOutcome,
  MicroscopeRenderOptions,
  TrackAnalysis,
  TrackSample,
} from '../types/contracts';

const DOMAIN_MIN = -6;
const DOMAIN_MAX = 6;
const HIDE_HALF_WIDTH = 0.8;
const PLOT_PAD_X = 12;
const PLOT_PAD_Y = 10;
const PLOT_LEFT_GUTTER = 38;
const PLOT_RIGHT_GUTTER = 10;
const AUTO_SCALE_CLAMP = 12;

const COLOR_PAPER = '#f8f6f1';
const COLOR_BG = '#fcfbf8';
const COLOR_STATS_BG = '#f4f1ea';
const COLOR_AIR = 'rgba(238, 245, 250, 0.94)';
const COLOR_INK = '#1b2128';
const COLOR_MUTED = '#525c68';
const COLOR_SUBDUED = '#6e7783';
const COLOR_EDGE = 'rgba(27, 33, 40, 0.16)';
const COLOR_GRID = 'rgba(27, 33, 40, 0.065)';
const COLOR_AXIS = 'rgba(27, 33, 40, 0.25)';
const COLOR_CYAN = '#0284c7';
const COLOR_ORANGE = '#d97706';
const COLOR_SUCCESS = '#059669';
const COLOR_DANGER = '#dc2626';

const FONT_FAMILY = '"Inter", system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';

export interface PlotLayoutMetrics {
  plotLeft: number;
  plotRight: number;
  plotWidth: number;
}

export interface YBounds {
  min: number;
  max: number;
}

export function getPlotLayoutMetrics(width: number): PlotLayoutMetrics {
  const plotLeft = PLOT_PAD_X + PLOT_LEFT_GUTTER;
  const plotRight = Math.max(plotLeft + 40, width - PLOT_PAD_X - PLOT_RIGHT_GUTTER);
  return {
    plotLeft,
    plotRight,
    plotWidth: plotRight - plotLeft,
  };
}

export function pixelToDomainX(offsetX: number, width: number): number | null {
  if (!Number.isFinite(offsetX) || !Number.isFinite(width) || width <= 0) {
    return null;
  }
  const { plotLeft, plotRight, plotWidth } = getPlotLayoutMetrics(width);
  if (offsetX < plotLeft || offsetX > plotRight) {
    return null;
  }
  const t = (offsetX - plotLeft) / plotWidth;
  return DOMAIN_MIN + t * (DOMAIN_MAX - DOMAIN_MIN);
}

export function formatNumClean(value: number): string {
  if (!Number.isFinite(value)) return 'Tanımsız';
  const rounded = Math.abs(value) < 1e-6 ? 0 : Math.round(value * 100) / 100;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(2).replace(/\.?0+$/, '');
}

export function formatOutcomeText(outcome: LimitOutcome): string {
  if (outcome.kind === 'finite') {
    return formatNumClean(outcome.value);
  }
  if (outcome.kind === 'infinite') {
    return outcome.sign > 0 ? '+∞' : '-∞';
  }
  return 'Tanımsız';
}

export function formatPointZeroText(value: number | null): string {
  if (value === null || !Number.isFinite(value)) {
    return 'Tanımsız';
  }
  return formatNumClean(value);
}

function clampToRange(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function computeTrackBounds(
  leftSamples: readonly TrackSample[],
  rightSamples: readonly TrackSample[],
  pick: 'y' | 'dy',
  extra0: number | null,
  extra1: number | null,
  extra2: number | null
): YBounds {
  let min = Infinity;
  let max = -Infinity;

  const scanSamples = (samples: readonly TrackSample[]): void => {
    for (let i = 0; i < samples.length; i++) {
      const s = samples[i];
      if (pick === 'y' && s.clamped) continue;
      const raw = s[pick];
      if (!Number.isFinite(raw)) continue;
      const v = clampToRange(raw, -AUTO_SCALE_CLAMP, AUTO_SCALE_CLAMP);
      if (v < min) min = v;
      if (v > max) max = v;
    }
  };

  const scanExtra = (extra: number | null): void => {
    if (extra === null || !Number.isFinite(extra)) return;
    const v = clampToRange(extra, -AUTO_SCALE_CLAMP, AUTO_SCALE_CLAMP);
    if (v < min) min = v;
    if (v > max) max = v;
  };

  scanSamples(leftSamples);
  scanSamples(rightSamples);
  scanExtra(extra0);
  scanExtra(extra1);
  scanExtra(extra2);

  if (!Number.isFinite(min) || !Number.isFinite(max)) {
    return { min: -3, max: 3 };
  }

  if (min > -0.5 && min < 0.5) min = Math.min(min, 0);
  if (max > -0.5 && max < 0.5) max = Math.max(max, 0);

  const span = max - min;
  const pad = Math.max(0.75, span * 0.16);
  let yMin = min - pad;
  let yMax = max + pad;

  if (yMax - yMin < 3.6) {
    const center = (yMin + yMax) / 2;
    yMin = center - 1.8;
    yMax = center + 1.8;
  }

  return { min: yMin, max: yMax };
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawCircleMarker(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  fill: string,
  stroke: string,
  lineWidth = 2.25
): void {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = lineWidth;
  ctx.strokeStyle = stroke;
  ctx.stroke();
}

function drawFrostedVeil(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  subtitle?: string
): void {
  ctx.save();
  ctx.fillStyle = COLOR_AIR;
  ctx.fillRect(x, y, w, h);

  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();

  ctx.strokeStyle = 'rgba(2, 132, 199, 0.14)';
  ctx.lineWidth = 1;
  const step = 12;
  for (let d = -h; d < w + h; d += step) {
    ctx.beginPath();
    ctx.moveTo(x + d, y);
    ctx.lineTo(x + d - h, y + h);
    ctx.stroke();
  }

  ctx.strokeStyle = 'rgba(2, 132, 199, 0.45)';
  ctx.setLineDash([4, 4]);
  ctx.strokeRect(x + 0.5, y + 0.5, Math.max(0, w - 1), Math.max(0, h - 1));
  ctx.setLineDash([]);

  const cx = x + w / 2;
  const cy = y + h / 2 - (subtitle ? 9 : 0);
  const badgeR = Math.min(16, Math.max(11, Math.min(w, h) * 0.2));

  ctx.beginPath();
  ctx.arc(cx, cy, badgeR, 0, Math.PI * 2);
  ctx.fillStyle = COLOR_INK;
  ctx.fill();

  ctx.fillStyle = COLOR_BG;
  ctx.font = `600 ${Math.round(badgeR * 1.1)}px ${FONT_FAMILY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('?', cx, cy + 0.5);

  if (subtitle && w >= 120) {
    ctx.fillStyle = COLOR_MUTED;
    ctx.font = `500 12px ${FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(subtitle, cx, cy + badgeR + 6);
  }

  ctx.restore();
}

function renderMicroscopeTop(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  analysis: TrackAnalysis,
  hideJoint: boolean
): void {
  const statsW = Math.min(240, Math.max(150, Math.round(w * 0.41)));
  const gap = 10;
  const scopeW = Math.max(140, w - statsW - gap);
  const statsX = x + scopeW + gap;

  // Sol kutu: 1000x x = 0 Eklem Mikroskobu
  ctx.save();
  drawRoundedRectPath(ctx, x, y, scopeW, h, 6);
  ctx.fillStyle = COLOR_BG;
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = COLOR_EDGE;
  ctx.stroke();
  ctx.clip();

  const cx = x + scopeW / 2;
  const cy = y + h / 2 + 6;

  // Odak yüksekliği ve eş oranlı ölçek
  const focusCandidates: number[] = [];
  if (analysis.limitLeft.kind === 'finite') focusCandidates.push(analysis.limitLeft.value);
  if (analysis.limitRight.kind === 'finite') focusCandidates.push(analysis.limitRight.value);
  if (analysis.pointZeroValue !== null && Number.isFinite(analysis.pointZeroValue)) {
    focusCandidates.push(analysis.pointZeroValue);
  }

  let yMin = 0;
  let yMax = 0;
  let yFocus = 0;
  if (focusCandidates.length > 0) {
    yMin = Math.min(...focusCandidates);
    yMax = Math.max(...focusCandidates);
    yFocus = (yMin + yMax) / 2;
  }

  const spread = yMax - yMin;
  const halfSpanY = Math.max(1.6, spread * 0.72 + 0.55);
  const usableH = Math.max(60, h - 34);
  const pxPerUnit = usableH / 2 / halfSpanY;

  const toScopeY = (val: number): number => cy - (val - yFocus) * pxPerUnit;

  // Mikroskop ızgara çizgileri
  ctx.strokeStyle = COLOR_GRID;
  ctx.lineWidth = 1;
  const gridStep = Math.max(18, Math.min(36, pxPerUnit));
  for (let gx = cx % gridStep; gx < x + scopeW; gx += gridStep) {
    if (gx <= x) continue;
    ctx.beginPath();
    ctx.moveTo(gx, y);
    ctx.lineTo(gx, y + h);
    ctx.stroke();
  }
  for (let gy = cy % gridStep; gy < y + h; gy += gridStep) {
    if (gy <= y) continue;
    ctx.beginPath();
    ctx.moveTo(x, gy);
    ctx.lineTo(x + scopeW, gy);
    ctx.stroke();
  }

  // x = 0 ve görünürse y = 0 eksenleri
  ctx.strokeStyle = COLOR_AXIS;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(cx, y);
  ctx.lineTo(cx, y + h);
  ctx.stroke();
  ctx.setLineDash([]);

  const zeroY = toScopeY(0);
  if (zeroY >= y + 20 && zeroY <= y + h - 8) {
    ctx.strokeStyle = 'rgba(27, 33, 40, 0.15)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, zeroY);
    ctx.lineTo(x + scopeW, zeroY);
    ctx.stroke();
  }

  if (!hideJoint) {
    const rayLen = Math.hypot(scopeW, h);

    // Sol teğet ışını (#28b5f6)
    if (analysis.limitLeft.kind === 'finite') {
      const anchorY = toScopeY(analysis.limitLeft.value);
      if (analysis.derivLeft.kind === 'finite') {
        const mL = analysis.derivLeft.value;
        const norm = Math.hypot(1, mL);
        const vx = -1 / norm;
        const vyCanvas = mL / norm;

        // Kırılma açısı referansı için kesikli ileri uzantı
        if (
          analysis.kinkAngleDeg !== null &&
          analysis.kinkAngleDeg > 0.01 &&
          analysis.checklist.step3Continuous
        ) {
          ctx.save();
          ctx.strokeStyle = 'rgba(2, 132, 199, 0.42)';
          ctx.lineWidth = 1.5;
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.moveTo(cx, anchorY);
          const extLen = Math.min(scopeW, h) * 0.28;
          ctx.lineTo(cx - vx * extLen, anchorY - vyCanvas * extLen);
          ctx.stroke();
          ctx.restore();
        }

        ctx.strokeStyle = COLOR_CYAN;
        ctx.lineWidth = 2.75;
        ctx.beginPath();
        ctx.moveTo(cx, anchorY);
        ctx.lineTo(cx + vx * rayLen, anchorY + vyCanvas * rayLen);
        ctx.stroke();
      } else if (analysis.derivLeft.kind === 'infinite') {
        ctx.strokeStyle = COLOR_CYAN;
        ctx.lineWidth = 2.75;
        ctx.beginPath();
        ctx.moveTo(cx - 1.5, anchorY);
        ctx.lineTo(cx - 1.5, anchorY + analysis.derivLeft.sign * rayLen);
        ctx.stroke();
      }
    } else if (analysis.limitLeft.kind === 'infinite') {
      ctx.strokeStyle = COLOR_DANGER;
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(cx - 4, cy);
      ctx.lineTo(cx - 4, analysis.limitLeft.sign > 0 ? y + 4 : y + h - 4);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Sağ teğet ışını (#f97316)
    if (analysis.limitRight.kind === 'finite') {
      const anchorY = toScopeY(analysis.limitRight.value);
      if (analysis.derivRight.kind === 'finite') {
        const mR = analysis.derivRight.value;
        const norm = Math.hypot(1, mR);
        const vx = 1 / norm;
        const vyCanvas = -mR / norm;

        ctx.strokeStyle = COLOR_ORANGE;
        ctx.lineWidth = 2.75;
        ctx.beginPath();
        ctx.moveTo(cx, anchorY);
        ctx.lineTo(cx + vx * rayLen, anchorY + vyCanvas * rayLen);
        ctx.stroke();
      } else if (analysis.derivRight.kind === 'infinite') {
        ctx.strokeStyle = COLOR_ORANGE;
        ctx.lineWidth = 2.75;
        ctx.beginPath();
        ctx.moveTo(cx + 1.5, anchorY);
        ctx.lineTo(cx + 1.5, anchorY - analysis.derivRight.sign * rayLen);
        ctx.stroke();
      }
    } else if (analysis.limitRight.kind === 'infinite') {
      ctx.strokeStyle = COLOR_DANGER;
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(cx + 4, cy);
      ctx.lineTo(cx + 4, analysis.limitRight.sign > 0 ? y + 4 : y + h - 4);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Kırılma açısı yayı (kinkAngleDeg)
    if (
      analysis.kinkAngleDeg !== null &&
      analysis.kinkAngleDeg > 0.01 &&
      analysis.limitLeft.kind === 'finite' &&
      analysis.limitRight.kind === 'finite'
    ) {
      const arcCenterY = toScopeY(analysis.limitLeft.value);
      const getForwardAngle = (d: LimitOutcome): number | null => {
        if (d.kind === 'finite') return Math.atan2(-d.value, 1);
        if (d.kind === 'infinite') return Math.atan2(-d.sign, 0);
        return null;
      };
      const aL = getForwardAngle(analysis.derivLeft);
      const aR = getForwardAngle(analysis.derivRight);
      if (aL !== null && aR !== null) {
        let diff = aR - aL;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        const arcR = Math.max(20, Math.min(scopeW, h) * 0.22);

        ctx.beginPath();
        ctx.moveTo(cx, arcCenterY);
        ctx.arc(cx, arcCenterY, arcR, aL, aL + diff, diff < 0);
        ctx.closePath();
        ctx.fillStyle = 'rgba(217, 119, 6, 0.18)';
        ctx.fill();

        ctx.beginPath();
        ctx.arc(cx, arcCenterY, arcR, aL, aL + diff, diff < 0);
        ctx.strokeStyle = COLOR_ORANGE;
        ctx.lineWidth = 2;
        ctx.stroke();

        const midAngle = aL + diff / 2;
        const labelR = arcR + 18;
        const lx = cx + Math.cos(midAngle) * labelR;
        const ly = arcCenterY + Math.sin(midAngle) * labelR;
        ctx.fillStyle = COLOR_INK;
        ctx.font = `600 12px ${FONT_FAMILY}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${analysis.kinkAngleDeg.toFixed(1)}°`, lx, ly);
      }
    }

    // Sol/Sağ limit açık halkaları (kopma varsa)
    const pVal = analysis.pointZeroValue;
    if (analysis.limitLeft.kind === 'finite') {
      const leftMatchesP0 =
        pVal !== null && Math.abs(analysis.limitLeft.value - pVal) < 1e-3;
      if (!leftMatchesP0 || !analysis.checklist.step3Continuous) {
        drawCircleMarker(ctx, cx, toScopeY(analysis.limitLeft.value), 5.5, COLOR_BG, COLOR_CYAN, 2.5);
      }
    }
    if (analysis.limitRight.kind === 'finite') {
      const rightMatchesP0 =
        pVal !== null && Math.abs(analysis.limitRight.value - pVal) < 1e-3;
      if (!rightMatchesP0 || !analysis.checklist.step3Continuous) {
        drawCircleMarker(
          ctx,
          cx,
          toScopeY(analysis.limitRight.value),
          5.5,
          COLOR_BG,
          COLOR_ORANGE,
          2.5
        );
      }
    }

    // f(0) dolu veya boş nokta
    if (pVal !== null && Number.isFinite(pVal)) {
      const py = toScopeY(pVal);
      if (analysis.checklist.step4Differentiable) {
        ctx.beginPath();
        ctx.arc(cx, py, 9, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(5, 150, 105, 0.2)';
        ctx.fill();
      }
      const pointColor = analysis.checklist.step3Continuous ? COLOR_SUCCESS : COLOR_DANGER;
      drawCircleMarker(ctx, cx, py, 6, pointColor, COLOR_BG, 2);
    } else {
      const holeY =
        analysis.limitLeft.kind === 'finite'
          ? toScopeY(analysis.limitLeft.value)
          : analysis.limitRight.kind === 'finite'
            ? toScopeY(analysis.limitRight.value)
            : cy;
      drawCircleMarker(ctx, cx, holeY, 6.5, COLOR_BG, COLOR_DANGER, 2.5);
      ctx.fillStyle = COLOR_DANGER;
      ctx.font = `600 11px ${FONT_FAMILY}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText('f(0) tanımsız', cx, Math.max(y + 38, holeY - 9));
    }
  } else {
    drawFrostedVeil(ctx, x, y, scopeW, h, 'x = 0 eklemi gizli');
  }

  // Üst rozet: 1000x x = 0
  const badgeText = '1000×  x = 0 Eklem';
  ctx.font = `600 11px ${FONT_FAMILY}`;
  const badgeW = ctx.measureText(badgeText).width + 14;
  drawRoundedRectPath(ctx, x + 8, y + 7, badgeW, 20, 10);
  ctx.fillStyle = 'rgba(252, 251, 248, 0.94)';
  ctx.fill();
  ctx.strokeStyle = COLOR_EDGE;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = COLOR_INK;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(badgeText, x + 15, y + 17);

  ctx.restore();

  // Sağ kutu: 5 canlı sayı (lim⁻, f(0), lim⁺, f'₋(0), f'₊(0))
  ctx.save();
  drawRoundedRectPath(ctx, statsX, y, statsW, h, 6);
  ctx.fillStyle = COLOR_STATS_BG;
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = COLOR_EDGE;
  ctx.stroke();

  const rows: readonly { label: string; value: string; accent: string }[] = [
    {
      label: 'lim⁻',
      value: hideJoint ? '?' : formatOutcomeText(analysis.limitLeft),
      accent: COLOR_CYAN,
    },
    {
      label: 'f(0)',
      value: hideJoint ? '?' : formatPointZeroText(analysis.pointZeroValue),
      accent: hideJoint
        ? COLOR_MUTED
        : analysis.checklist.step3Continuous
          ? COLOR_SUCCESS
          : COLOR_DANGER,
    },
    {
      label: 'lim⁺',
      value: hideJoint ? '?' : formatOutcomeText(analysis.limitRight),
      accent: COLOR_ORANGE,
    },
    {
      label: "f'(0⁻)",
      value: hideJoint ? '?' : formatOutcomeText(analysis.derivLeft),
      accent: COLOR_CYAN,
    },
    {
      label: "f'(0⁺)",
      value: hideJoint ? '?' : formatOutcomeText(analysis.derivRight),
      accent: COLOR_ORANGE,
    },
  ];

  const innerPadY = 6;
  const rowH = (h - innerPadY * 2) / rows.length;
  const valFontSize = Math.max(15, Math.min(20, Math.floor(rowH * 0.6)));

  rows.forEach((row, idx) => {
    const ry = y + innerPadY + idx * rowH;
    const midY = ry + rowH / 2;

    if (idx > 0) {
      ctx.strokeStyle = 'rgba(27, 33, 40, 0.08)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(statsX + 10, ry);
      ctx.lineTo(statsX + statsW - 10, ry);
      ctx.stroke();
    }

    // Renk noktası
    ctx.beginPath();
    ctx.arc(statsX + 13, midY, 3.5, 0, Math.PI * 2);
    ctx.fillStyle = row.accent;
    ctx.fill();

    // Etiket
    ctx.fillStyle = COLOR_MUTED;
    ctx.font = `500 13px ${FONT_FAMILY}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(row.label, statsX + 22, midY);

    // Büyük canlı sayı
    ctx.fillStyle = hideJoint ? COLOR_MUTED : COLOR_INK;
    ctx.font = `600 ${valFontSize}px ${FONT_FAMILY}`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(row.value, statsX + statsW - 10, midY);
  });

  ctx.restore();
}

function interpolateSampleValue(
  samples: readonly TrackSample[],
  x: number,
  pick: 'y' | 'dy'
): number {
  if (samples.length === 0) return NaN;
  if (x <= samples[0].x) return samples[0][pick];
  const last = samples[samples.length - 1];
  if (x >= last.x) return last[pick];

  let lo = 0;
  let hi = samples.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (samples[mid].x <= x) {
      lo = mid;
    } else {
      hi = mid;
    }
  }
  const s0 = samples[lo];
  const s1 = samples[hi];
  const v0 = s0[pick];
  const v1 = s1[pick];
  if (!Number.isFinite(v0) || !Number.isFinite(v1)) {
    return Math.abs(x - s0.x) < Math.abs(s1.x - x) ? v0 : v1;
  }
  const span = s1.x - s0.x;
  if (span <= 0) return v0;
  const t = (x - s0.x) / span;
  return v0 + t * (v1 - v0);
}

function evaluateDisplayAtX(
  analysis: TrackAnalysis,
  x: number,
  pick: 'y' | 'dy'
): number {
  if (Math.abs(x) < 1e-4) {
    if (pick === 'y') {
      return analysis.pointZeroValue ?? NaN;
    }
    if (analysis.checklist.step4Differentiable && analysis.derivLeft.kind === 'finite') {
      return analysis.derivLeft.value;
    }
    return NaN;
  }
  if (x < 0) {
    return interpolateSampleValue(analysis.leftSamples, x, pick);
  }
  return interpolateSampleValue(analysis.rightSamples, x, pick);
}

interface ChartPlotParams {
  boxX: number;
  boxY: number;
  boxW: number;
  boxH: number;
  plotLeft: number;
  plotWidth: number;
  yBounds: YBounds;
  title: string;
  titleColor: string;
  curveColor: string;
  pick: 'y' | 'dy';
  analysis: TrackAnalysis;
  hideJoint: boolean;
  telemetryX: number;
  hoverX: number | null;
}

function renderSyncChart(ctx: CanvasRenderingContext2D, params: ChartPlotParams): void {
  const {
    boxX,
    boxY,
    boxW,
    boxH,
    plotLeft,
    plotWidth,
    yBounds,
    title,
    titleColor,
    curveColor,
    pick,
    analysis,
    hideJoint,
    telemetryX,
    hoverX,
  } = params;

  const topPad = 8;
  const bottomPad = 8;
  const innerH = Math.max(24, boxH - topPad - bottomPad);
  const ySpan = Math.max(1e-6, yBounds.max - yBounds.min);

  const toX = (xVal: number): number =>
    plotLeft + ((xVal - DOMAIN_MIN) / (DOMAIN_MAX - DOMAIN_MIN)) * plotWidth;
  const toY = (yVal: number): number =>
    boxY + topPad + ((yBounds.max - yVal) / ySpan) * innerH;

  ctx.save();
  drawRoundedRectPath(ctx, boxX, boxY, boxW, boxH, 6);
  ctx.fillStyle = COLOR_BG;
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = COLOR_EDGE;
  ctx.stroke();
  ctx.clip();

  // Dikey x ızgara çizgileri (-4, -2, 0, 2, 4)
  for (const gxVal of [-4, -2, 0, 2, 4]) {
    const px = toX(gxVal);
    ctx.strokeStyle = gxVal === 0 ? COLOR_AXIS : COLOR_GRID;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(px, boxY);
    ctx.lineTo(px, boxY + boxH);
    ctx.stroke();
  }

  // Yatay y = 0 ekseni
  if (yBounds.min <= 0 && yBounds.max >= 0) {
    const py0 = toY(0);
    ctx.strokeStyle = COLOR_AXIS;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(plotLeft, py0);
    ctx.lineTo(plotLeft + plotWidth, py0);
    ctx.stroke();
  }

  // Sol y-ekseni ölçek etiketleri
  ctx.fillStyle = COLOR_SUBDUED;
  ctx.font = `500 10px ${FONT_FAMILY}`;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillText(formatNumClean(yBounds.max), plotLeft - 5, boxY + topPad + 4);
  ctx.fillText(formatNumClean(yBounds.min), plotLeft - 5, boxY + boxH - bottomPad - 4);

  // Eğri çizimi (sol ve sağ parçalar ayrı)
  const drawBranch = (
    samples: readonly TrackSample[],
    edgeOutcome: LimitOutcome | null,
    edgeAtStart: boolean
  ): void => {
    ctx.strokeStyle = curveColor;
    ctx.lineWidth = 2.25;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.beginPath();

    let penDown = false;
    let prevY: number | null = null;

    const pushPoint = (px: number, rawY: number): void => {
      if (!Number.isFinite(rawY)) {
        penDown = false;
        prevY = null;
        return;
      }
      if (prevY !== null && Math.abs(rawY - prevY) > ySpan * 0.75) {
        penDown = false;
      }
      const clampedY = clampToRange(rawY, yBounds.min - ySpan * 0.4, yBounds.max + ySpan * 0.4);
      const sy = toY(clampedY);
      if (!penDown) {
        ctx.moveTo(px, sy);
        penDown = true;
      } else {
        ctx.lineTo(px, sy);
      }
      prevY = rawY;
    };

    if (edgeAtStart && edgeOutcome?.kind === 'finite') {
      pushPoint(toX(0), edgeOutcome.value);
    }

    for (const s of samples) {
      if (pick === 'y' && s.clamped) {
        penDown = false;
        prevY = null;
        continue;
      }
      pushPoint(toX(s.x), s[pick]);
    }

    if (!edgeAtStart && edgeOutcome?.kind === 'finite') {
      pushPoint(toX(0), edgeOutcome.value);
    }

    ctx.stroke();
  };

  const leftEdge = hideJoint
    ? null
    : pick === 'y'
      ? analysis.limitLeft
      : analysis.derivLeft;
  const rightEdge = hideJoint
    ? null
    : pick === 'y'
      ? analysis.limitRight
      : analysis.derivRight;

  drawBranch(analysis.leftSamples, leftEdge, false);
  drawBranch(analysis.rightSamples, rightEdge, true);

  // x = 0 eklem işaretçisi
  const zeroX = toX(0);
  if (!hideJoint) {
    if (pick === 'y') {
      const p0 = analysis.pointZeroValue;
      if (analysis.limitLeft.kind === 'finite') {
        const match = p0 !== null && Math.abs(analysis.limitLeft.value - p0) < 1e-3;
        if (!match || !analysis.checklist.step3Continuous) {
          drawCircleMarker(ctx, zeroX, toY(analysis.limitLeft.value), 3.8, COLOR_BG, COLOR_INK, 1.8);
        }
      }
      if (analysis.limitRight.kind === 'finite') {
        const match = p0 !== null && Math.abs(analysis.limitRight.value - p0) < 1e-3;
        if (!match || !analysis.checklist.step3Continuous) {
          drawCircleMarker(ctx, zeroX, toY(analysis.limitRight.value), 3.8, COLOR_BG, COLOR_INK, 1.8);
        }
      }
      if (p0 !== null && Number.isFinite(p0)) {
        const c = analysis.checklist.step3Continuous ? COLOR_SUCCESS : COLOR_DANGER;
        drawCircleMarker(ctx, zeroX, toY(p0), 4.2, c, COLOR_BG, 1.5);
      }
    } else {
      // f'(x) süreksizlik / sıçrama göstergesi (#ef4444)
      if (analysis.checklist.step4Differentiable && analysis.derivLeft.kind === 'finite') {
        drawCircleMarker(
          ctx,
          zeroX,
          toY(analysis.derivLeft.value),
          4.2,
          COLOR_SUCCESS,
          COLOR_BG,
          1.5
        );
      } else {
        const dL = analysis.derivLeft;
        const dR = analysis.derivRight;
        const bothFinite = dL.kind === 'finite' && dR.kind === 'finite';
        const hasJump = bothFinite && Math.abs(dL.value - dR.value) > 1e-4;

        if (!bothFinite || hasJump) {
          const y1 =
            dL.kind === 'finite'
              ? toY(clampToRange(dL.value, yBounds.min, yBounds.max))
              : boxY + topPad;
          const y2 =
            dR.kind === 'finite'
              ? toY(clampToRange(dR.value, yBounds.min, yBounds.max))
              : boxY + boxH - bottomPad;

          ctx.save();
          ctx.strokeStyle = COLOR_DANGER;
          ctx.lineWidth = 2;
          ctx.setLineDash([3, 3]);
          ctx.beginPath();
          ctx.moveTo(zeroX, Math.min(y1, y2));
          ctx.lineTo(zeroX, Math.max(y1, y2));
          ctx.stroke();
          ctx.restore();
        }

        if (dL.kind === 'finite') {
          drawCircleMarker(
            ctx,
            zeroX,
            toY(clampToRange(dL.value, yBounds.min, yBounds.max)),
            3.8,
            COLOR_BG,
            COLOR_DANGER,
            2
          );
        }
        if (dR.kind === 'finite' && (!bothFinite || hasJump)) {
          drawCircleMarker(
            ctx,
            zeroX,
            toY(clampToRange(dR.value, yBounds.min, yBounds.max)),
            3.8,
            COLOR_BG,
            COLOR_DANGER,
            2
          );
        }

        ctx.fillStyle = COLOR_DANGER;
        ctx.font = `600 10px ${FONT_FAMILY}`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(hasJump ? "f' sıçrama" : "f' tanımsız", zeroX + 6, boxY + 7);
      }
    }
  }

  // Araç telemetri tarama çizgisi (telemetry.x)
  if (Number.isFinite(telemetryX) && telemetryX >= DOMAIN_MIN && telemetryX <= DOMAIN_MAX) {
    const tx = toX(telemetryX);
    ctx.strokeStyle = 'rgba(27, 33, 40, 0.48)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(tx, boxY);
    ctx.lineTo(tx, boxY + boxH);
    ctx.stroke();

    if (!(hideJoint && Math.abs(telemetryX) <= HIDE_HALF_WIDTH)) {
      const valAtTel = evaluateDisplayAtX(analysis, telemetryX, pick);
      if (Number.isFinite(valAtTel)) {
        const cyDot = toY(clampToRange(valAtTel, yBounds.min, yBounds.max));
        drawCircleMarker(ctx, tx, cyDot, 4, curveColor, COLOR_BG, 1.5);
      }
    }
  }

  // Fare taraması (hoverX)
  if (hoverX !== null && Number.isFinite(hoverX) && hoverX >= DOMAIN_MIN && hoverX <= DOMAIN_MAX) {
    const hx = toX(hoverX);
    ctx.save();
    ctx.strokeStyle = 'rgba(2, 132, 199, 0.78)';
    ctx.lineWidth = 1.25;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(hx, boxY);
    ctx.lineTo(hx, boxY + boxH);
    ctx.stroke();
    ctx.restore();

    const isHoverHidden = hideJoint && Math.abs(hoverX) <= HIDE_HALF_WIDTH;
    const hoverVal = isHoverHidden ? NaN : evaluateDisplayAtX(analysis, hoverX, pick);
    if (!isHoverHidden && Number.isFinite(hoverVal)) {
      const hy = toY(clampToRange(hoverVal, yBounds.min, yBounds.max));
      drawCircleMarker(ctx, hx, hy, 4.5, COLOR_BG, COLOR_CYAN, 2);
    }

    const valLabel = isHoverHidden
      ? '?'
      : Number.isFinite(hoverVal)
        ? formatNumClean(hoverVal)
        : 'Tanımsız';
    const fnName = pick === 'y' ? 'f' : "f'";
    const readout = `x=${hoverX.toFixed(2)}  ${fnName}=${valLabel}`;
    ctx.font = `500 11px ${FONT_FAMILY}`;
    const rw = ctx.measureText(readout).width + 12;
    drawRoundedRectPath(ctx, boxX + boxW - rw - 8, boxY + 6, rw, 19, 9.5);
    ctx.fillStyle = 'rgba(252, 251, 248, 0.95)';
    ctx.fill();
    ctx.strokeStyle = COLOR_EDGE;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = COLOR_INK;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(readout, boxX + boxW - 14, boxY + 15.5);
  }

  // Gizli eklem perdesi (x in [-0.8, 0.8])
  if (hideJoint) {
    const vx1 = toX(-HIDE_HALF_WIDTH);
    const vx2 = toX(HIDE_HALF_WIDTH);
    drawFrostedVeil(ctx, vx1, boxY, Math.max(24, vx2 - vx1), boxH);
  }

  // Sol üst grafik etiketi (f(x) veya f'(x))
  drawRoundedRectPath(ctx, plotLeft + 6, boxY + 6, 36, 19, 9.5);
  ctx.fillStyle = 'rgba(252, 251, 248, 0.94)';
  ctx.fill();
  ctx.strokeStyle = COLOR_EDGE;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = titleColor;
  ctx.font = `600 12px ${FONT_FAMILY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, plotLeft + 24, boxY + 15.5);

  ctx.restore();
}

export function renderMicroscopeCanvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  options: MicroscopeRenderOptions
): void {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return;
  }

  const dpr = Math.max(1, Number.isFinite(options.dpr) ? options.dpr : 1);
  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);

  ctx.fillStyle = COLOR_PAPER;
  ctx.fillRect(0, 0, width, height);

  const innerW = Math.max(200, width - PLOT_PAD_X * 2);
  const topH = Math.max(140, Math.round(height * 0.44));

  renderMicroscopeTop(
    ctx,
    PLOT_PAD_X,
    PLOT_PAD_Y,
    innerW,
    topH,
    options.analysis,
    options.hideJoint
  );

  const chartsTop = PLOT_PAD_Y + topH + 10;
  const chartsH = Math.max(120, height - chartsTop - PLOT_PAD_Y);
  const chartGap = 8;
  const fH = Math.floor((chartsH - chartGap) / 2);
  const fpH = chartsH - chartGap - fH;

  const { plotLeft, plotWidth } = getPlotLayoutMetrics(width);

  const fBounds = computeTrackBounds(
    options.analysis.leftSamples,
    options.analysis.rightSamples,
    'y',
    options.hideJoint ? null : options.analysis.pointZeroValue,
    !options.hideJoint && options.analysis.limitLeft.kind === 'finite'
      ? options.analysis.limitLeft.value
      : null,
    !options.hideJoint && options.analysis.limitRight.kind === 'finite'
      ? options.analysis.limitRight.value
      : null
  );

  const fpBounds = computeTrackBounds(
    options.analysis.leftSamples,
    options.analysis.rightSamples,
    'dy',
    !options.hideJoint && options.analysis.derivLeft.kind === 'finite'
      ? options.analysis.derivLeft.value
      : null,
    !options.hideJoint && options.analysis.derivRight.kind === 'finite'
      ? options.analysis.derivRight.value
      : null,
    null
  );

  renderSyncChart(ctx, {
    boxX: PLOT_PAD_X,
    boxY: chartsTop,
    boxW: innerW,
    boxH: fH,
    plotLeft,
    plotWidth,
    yBounds: fBounds,
    title: 'f(x)',
    titleColor: COLOR_INK,
    curveColor: COLOR_INK,
    pick: 'y',
    analysis: options.analysis,
    hideJoint: options.hideJoint,
    telemetryX: options.telemetry.x,
    hoverX: options.hoverX,
  });

  renderSyncChart(ctx, {
    boxX: PLOT_PAD_X,
    boxY: chartsTop + fH + chartGap,
    boxW: innerW,
    boxH: fpH,
    plotLeft,
    plotWidth,
    yBounds: fpBounds,
    title: "f'(x)",
    titleColor: COLOR_CYAN,
    curveColor: COLOR_CYAN,
    pick: 'dy',
    analysis: options.analysis,
    hideJoint: options.hideJoint,
    telemetryX: options.telemetry.x,
    hoverX: options.hoverX,
  });

  ctx.restore();
}
