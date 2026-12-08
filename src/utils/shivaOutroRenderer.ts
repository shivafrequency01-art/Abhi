/**
 * 5-Second Cinematic Animated Outro End-Screen Engine for SHIVA FREQUENCY
 *
 * Renders an ultra-crisp, high-CTR YouTube Outro End-Screen for 5.0 seconds at the end of
 * every exported video and during live canvas preview:
 * - 0.0s - 0.8s: Cinematic fade-in and scale-up from center.
 * - 0.8s - 4.4s: Breathing golden-cyan aura with rising embers & illuminated Lord Shiva silhouette.
 * - 4.4s - 5.0s: Smooth fade-to-black.
 * - High-contrast typography:
 *     "SUBSCRIBE TO SHIVA FREQUENCY CHANNEL" (38px-44px bold golden-white)
 *     "FOR MORE SHIVA SONGS" (28px-32px bold glowing cyan-white)
 *     "🔱 HAR HAR MAHADEV 🔱" (44px-52px bold fiery gold)
 * - Pulsing YouTube Subscribe Pill: "🔔 SUBSCRIBE"
 */

import {
  drawVectorBellIcon,
  drawVectorTrishulIcon,
} from './canvasVectorSymbols';

export const OUTRO_DURATION_SEC = 5.0;

export interface OutroRenderOptions {
  primaryColor?: string;
  secondaryColor?: string;
  accentColor?: string;
}

export function renderShivaOutroFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  elapsedSec: number,
  totalDurationSec: number = OUTRO_DURATION_SEC,
  options?: OutroRenderOptions
): void {
  const minDim = Math.min(width, height);
  const cx = width * 0.5;
  const cy = height * 0.5;
  const clampedElapsed = Math.max(0, Math.min(totalDurationSec, elapsedSec));

  // 1. Motion Transitions:
  // - First 0.8s: Fade-in and gentle scale-up
  const introDuration = 0.8;
  const introProgress = Math.min(1, clampedElapsed / introDuration);
  const introAlpha = introProgress;
  const introScale = 0.94 + 0.06 * Math.sin(introProgress * (Math.PI / 2));

  // - 0.8s to 4.4s: Gentle breathing pulse
  const breath = 0.5 + 0.5 * Math.sin((clampedElapsed - introDuration) * 3.5);

  // - Final 0.6s: Smooth fade to black
  const fadeOutDuration = 0.6;
  const fadeOutStart = totalDurationSec - fadeOutDuration;
  const outroAlpha =
    clampedElapsed >= fadeOutStart
      ? Math.max(0, (totalDurationSec - clampedElapsed) / fadeOutDuration)
      : 1;

  const masterAlpha = Math.max(0, Math.min(1, introAlpha * outroAlpha));

  ctx.save();
  ctx.globalAlpha = 1;

  // Pitch-black base background
  ctx.fillStyle = '#030509';
  ctx.fillRect(0, 0, width, height);

  if (masterAlpha <= 0) {
    ctx.restore();
    return;
  }

  ctx.globalAlpha = masterAlpha;

  // Apply scale from center during intro
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(introScale, introScale);
  ctx.translate(-cx, -cy);

  // 2. Deep Cosmic Golden & Cyan Radial Aura
  const auraGrad = ctx.createRadialGradient(
    cx,
    cy * 0.96,
    minDim * 0.04,
    cx,
    cy * 0.96,
    minDim * 0.72
  );
  auraGrad.addColorStop(0, 'rgba(251, 191, 36, 0.28)'); // warm golden core
  auraGrad.addColorStop(0.3, 'rgba(245, 158, 11, 0.16)');
  auraGrad.addColorStop(0.55, 'rgba(6, 182, 212, 0.14)'); // celestial cyan halo
  auraGrad.addColorStop(0.85, 'rgba(4, 7, 16, 0.88)');
  auraGrad.addColorStop(1, 'rgba(3, 5, 9, 0.98)');

  ctx.fillStyle = auraGrad;
  ctx.fillRect(0, 0, width, height);

  // 3. Rising Stardust & Golden Embers (Deterministic procedural particles)
  const particleCount = 48;
  for (let i = 0; i < particleCount; i++) {
    const seed = i * 79.19;
    const initialX = ((Math.sin(seed * 1.3) * 0.5 + 0.5) * 0.9 + 0.05) * width;
    const speed = 45 + (seed % 35);
    const yTravel = (clampedElapsed * speed + (seed % 100) * 8) % (height + 40);
    const pY = height + 20 - yTravel;
    const pX = initialX + Math.sin(pY * 0.012 + clampedElapsed * 2.2 + i) * 22;
    const size = 1.4 + (i % 3) * 1.1;

    const pAlpha =
      Math.max(0, Math.sin((pY / height) * Math.PI)) *
      (0.4 + 0.5 * Math.sin(clampedElapsed * 3 + i));

    ctx.save();
    ctx.globalAlpha = masterAlpha * pAlpha;
    ctx.fillStyle = i % 3 === 0 ? '#38BDF8' : i % 2 === 0 ? '#FDE68A' : '#FBBF24';
    ctx.shadowColor = i % 3 === 0 ? '#0284C7' : '#F59E0B';
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.arc(pX, pY, size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 4. Softly Illuminated Center-Background Lord Shiva & Trishul Silhouette
  drawOutroShivaSilhouette(ctx, cx, cy * 0.96, minDim, breath, masterAlpha);

  // 5. Animated YouTube Subscribe Pill ("🔔 SUBSCRIBE")
  drawSubscribePill(ctx, cx, height * 0.19, minDim, clampedElapsed, breath);

  // 6. High-Contrast Typography (Proportional to Canvas)
  // a) Main Heading: "SUBSCRIBE TO SHIVA FREQUENCY CHANNEL"
  const mainHeadingY = height * 0.38;
  const mainSize = Math.round(minDim * 0.054); // ~39px on 1280x720 (range 38-44px)
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `800 ${mainSize}px "Cinzel", Georgia, serif`;
  ctx.shadowColor = 'rgba(0, 0, 0, 0.96)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 3;

  const headGrad = ctx.createLinearGradient(
    cx - width * 0.4,
    mainHeadingY,
    cx + width * 0.4,
    mainHeadingY
  );
  headGrad.addColorStop(0, '#FDE68A');
  headGrad.addColorStop(0.5, '#FFFFFF');
  headGrad.addColorStop(1, '#F59E0B');
  ctx.fillStyle = headGrad;

  const mainText = 'SUBSCRIBE TO SHIVA FREQUENCY CHANNEL';
  ctx.fillText(mainText, cx, mainHeadingY, width * 0.92);
  ctx.restore();

  // b) Sub-Heading: "FOR MORE SHIVA SONGS"
  const subHeadingY = height * 0.50;
  const subSize = Math.round(minDim * 0.040); // ~29px on 1280x720 (range 28-32px)
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 ${subSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.shadowColor = 'rgba(6, 182, 212, 0.85)';
  ctx.shadowBlur = 14;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 2;
  ctx.fillStyle = '#E0F2FE';

  const subText = 'FOR MORE SHIVA SONGS';
  const trackedSub = subText.split('').join('\u200A');
  ctx.fillText(trackedSub, cx, subHeadingY, width * 0.86);
  ctx.restore();

  // c) Closing Sacred Chant: "🔱 HAR HAR MAHADEV 🔱"
  const chantY = height * 0.67;
  const chantSize = Math.round(minDim * 0.068); // ~49px on 1280x720 (range 44-52px)
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `800 ${chantSize}px "Cinzel", Georgia, serif`;
  ctx.shadowColor = 'rgba(245, 158, 11, 0.92)';
  ctx.shadowBlur = 22 + Math.round(breath * 8);
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 4;

  const chantGrad = ctx.createLinearGradient(
    cx - width * 0.35,
    chantY,
    cx + width * 0.35,
    chantY
  );
  chantGrad.addColorStop(0, '#F59E0B');
  chantGrad.addColorStop(0.5, '#FEF08A');
  chantGrad.addColorStop(1, '#EA580C');
  ctx.fillStyle = chantGrad;

  const chantText = 'HAR HAR MAHADEV';
  const chantW = Math.min(width * 0.74, ctx.measureText(chantText).width);
  ctx.fillText(chantText, cx, chantY, width * 0.74);
  const trishulSize = Math.max(22, Math.round(chantSize * 0.85));
  const trishulOffset = chantW * 0.5 + trishulSize * 0.85;
  drawVectorTrishulIcon(ctx, cx - trishulOffset, chantY, trishulSize, '#FBBF24');
  drawVectorTrishulIcon(ctx, cx + trishulOffset, chantY, trishulSize, '#FBBF24');
  ctx.restore();

  // d) Official Footer Subtitle
  const footerY = height * 0.88;
  const footerSize = Math.round(minDim * 0.022);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `600 ${footerSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.shadowColor = 'rgba(0, 0, 0, 0.9)';
  ctx.shadowBlur = 8;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
  const footerText = 'LIKE · SHARE · SUBSCRIBE · TAP THE BELL ICON';
  ctx.fillText(footerText, cx, footerY, width * 0.84);
  ctx.restore();

  ctx.restore(); // Restore intro scale transform
  ctx.restore(); // Restore master save
}

/**
 * Draws the soft glowing Lord Shiva & Trishul silhouette in the center-background of the Outro
 */
function drawOutroShivaSilhouette(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  minDim: number,
  breath: number,
  masterAlpha: number
): void {
  ctx.save();
  // Keep silhouette softly blended (~0.35 to 0.45) so text remains 100% legible
  ctx.globalAlpha = masterAlpha * (0.34 + breath * 0.12);
  ctx.translate(cx, cy);

  const s = minDim * 0.22;

  // Background Sacred Radial Glow behind Lord Shiva
  const haloRad = s * 1.5;
  const haloGrad = ctx.createRadialGradient(0, -s * 0.3, s * 0.2, 0, -s * 0.3, haloRad);
  haloGrad.addColorStop(0, 'rgba(251, 191, 36, 0.35)');
  haloGrad.addColorStop(0.6, 'rgba(6, 182, 212, 0.12)');
  haloGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = haloGrad;
  ctx.beginPath();
  ctx.arc(0, -s * 0.3, haloRad, 0, Math.PI * 2);
  ctx.fill();

  // Sacred Halo Rings
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.45)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, -s * 0.35, s * 0.85, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, -s * 0.35, s * 0.98, 0, Math.PI * 2);
  ctx.stroke();

  // Meditating Torso Silhouette (Dark Obsidian with Golden Outline)
  ctx.fillStyle = '#05070E';
  ctx.strokeStyle = '#F59E0B';
  ctx.lineWidth = 3.5;
  ctx.shadowColor = '#F59E0B';
  ctx.shadowBlur = 14;

  ctx.beginPath();
  ctx.moveTo(0, -s * 0.52); // Head top
  ctx.quadraticCurveTo(s * 0.38, -s * 0.42, s * 0.68, s * 0.32); // Right shoulder
  ctx.lineTo(s * 0.90, s * 0.95); // Right knee
  ctx.lineTo(-s * 0.90, s * 0.95); // Left knee
  ctx.lineTo(-s * 0.68, s * 0.32); // Left shoulder
  ctx.quadraticCurveTo(-s * 0.38, -s * 0.42, 0, -s * 0.52);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Golden Trishul behind head
  ctx.strokeStyle = '#FBBF24';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, -s * 1.45);
  ctx.lineTo(0, s * 0.65);
  ctx.moveTo(-s * 0.44, -s * 1.05);
  ctx.quadraticCurveTo(-s * 0.48, -s * 0.72, 0, -s * 0.76);
  ctx.quadraticCurveTo(s * 0.48, -s * 0.72, s * 0.44, -s * 1.05);
  ctx.stroke();

  // Crescent Moon (Chandrashekhar)
  ctx.fillStyle = '#FDE68A';
  ctx.beginPath();
  ctx.arc(-s * 0.38, -s * 1.0, s * 0.34, 0.3 * Math.PI, 1.7 * Math.PI);
  ctx.arc(-s * 0.16, -s * 1.0, s * 0.28, 1.6 * Math.PI, 0.4 * Math.PI, true);
  ctx.closePath();
  ctx.fill();

  // Tripundra Tilak
  ctx.fillStyle = '#FFFFFF';
  for (const yOff of [-s * 0.68, -s * 0.58, -s * 0.48]) {
    ctx.fillRect(-s * 0.22, yOff, s * 0.44, s * 0.05);
  }

  // Third Eye (Trinetra)
  ctx.fillStyle = '#FF6B00';
  ctx.beginPath();
  ctx.ellipse(0, -s * 0.58, s * 0.08, s * 0.18, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(0, -s * 0.58, s * 0.04, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

/**
 * Draws the animated YouTube Subscribe pill badge
 */
function drawSubscribePill(
  ctx: CanvasRenderingContext2D,
  cx: number,
  y: number,
  minDim: number,
  elapsedSec: number,
  breath: number
): void {
  ctx.save();
  // Pill pulse scale: 1.0 + 0.035 * sin
  const pulseScale = 1.0 + 0.035 * Math.sin(elapsedSec * 4.2);
  ctx.translate(cx, y);
  ctx.scale(pulseScale, pulseScale);

  const pillFont = Math.round(minDim * 0.030); // ~22px on 720p
  ctx.font = `800 ${pillFont}px "Plus Jakarta Sans", system-ui, sans-serif`;
  const text = 'SUBSCRIBE';
  const metrics = ctx.measureText(text);
  const bellSize = Math.max(16, Math.round(pillFont * 0.95));
  const gap = Math.round(bellSize * 0.55);
  const padX = Math.round(minDim * 0.038);
  const contentW = bellSize + gap + metrics.width;
  const pillW = contentW + padX * 2;
  const pillH = Math.round(minDim * 0.062);
  const radius = pillH * 0.5;

  // Outer glowing aura
  ctx.shadowColor = 'rgba(220, 38, 38, 0.9)';
  ctx.shadowBlur = 16 + Math.round(breath * 8);
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 2;

  // YouTube Red Capsule fill
  const pillGrad = ctx.createLinearGradient(-pillW * 0.5, 0, pillW * 0.5, 0);
  pillGrad.addColorStop(0, '#DC2626'); // Vibrant YouTube Red
  pillGrad.addColorStop(1, '#B91C1C');

  ctx.fillStyle = pillGrad;
  ctx.beginPath();
  ctx.roundRect(-pillW * 0.5, -pillH * 0.5, pillW, pillH, radius);
  ctx.fill();

  // Crisp Golden-White Rim border
  ctx.strokeStyle = '#FDE68A';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Vector Golden Bell icon + White Bold Pill text
  const bellCx = -contentW * 0.5 + bellSize * 0.5;
  drawVectorBellIcon(ctx, bellCx, 0, bellSize, '#FDE68A');

  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
  ctx.shadowBlur = 8;
  ctx.fillText(text, -contentW * 0.5 + bellSize + gap, 1);

  ctx.restore();
}
