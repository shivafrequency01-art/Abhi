/**
 * 2.5-Second Instant-Music Brand Intro Overlay Engine for SHIVA FREQUENCY
 *
 * Renders a sleek, cinematic intro overlay during the first 2.5 seconds (0.0s to 2.5s)
 * on top of the active Shiva artwork with zero audio delay:
 * - 0.0s - 0.5s: Cinematic fade-in and scale-up from center.
 * - 0.0s - 0.6s: Subtle golden divider line expanding outward from center.
 * - 0.5s - 2.0s: Full vibrancy with gentle breathing glow.
 * - 2.0s - 2.5s: Smooth fade-out dissolving seamlessly into the main visualizer.
 *
 * Features:
 * - Top glowing badge (24px–28px bold uppercase, cyan-gold gradient): "🔱 SHIVA FREQUENCY PRESENTS"
 * - Center-lower display title (42px–50px bold uppercase, golden-white gradient with dark shadow): mainTopic
 * - Soft cinematic radial contrast scrim preserving background Shiva artwork visibility.
 */

import {
  drawVectorTrishulIcon,
  stripCanvasUnsafeEmojis,
} from './canvasVectorSymbols';

export const INTRO_DURATION_SEC = 2.5;

export interface IntroRenderOptions {
  primaryColor?: string;
  secondaryColor?: string;
  accentColor?: string;
}

export function renderShivaIntroOverlay(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  elapsedSec: number,
  topicTitle: string,
  totalDurationSec: number = INTRO_DURATION_SEC,
  _options?: IntroRenderOptions
): void {
  const clampedElapsed = Math.max(0, Math.min(totalDurationSec, elapsedSec));
  if (clampedElapsed >= totalDurationSec) return;

  const minDim = Math.min(width, height);
  const cx = width * 0.5;
  const cy = height * 0.48;

  // 1. Motion Transitions:
  // - First 0.5s: Fade-in and subtle scale-up
  const fadeInDuration = 0.5;
  const fadeInProgress = Math.min(1, clampedElapsed / fadeInDuration);
  const introAlpha = fadeInProgress;
  const introScale = 0.95 + 0.05 * Math.sin(fadeInProgress * (Math.PI / 2));

  // - Final 0.5s (2.0s to 2.5s): Smooth fade-out into main visualizer
  const fadeOutDuration = 0.5;
  const fadeOutStart = totalDurationSec - fadeOutDuration;
  const outroAlpha =
    clampedElapsed >= fadeOutStart
      ? Math.max(0, (totalDurationSec - clampedElapsed) / fadeOutDuration)
      : 1;

  const masterAlpha = Math.max(0, Math.min(1, introAlpha * outroAlpha));
  if (masterAlpha <= 0) return;

  // Divider line expands from center over first 0.6s
  const dividerProgress = Math.min(1, clampedElapsed / 0.6);
  const dividerEase = 1 - Math.pow(1 - dividerProgress, 3); // cubic ease out

  const cleanTitle = (
    stripCanvasUnsafeEmojis(topicTitle) || 'HAR HAR MAHADEV'
  ).toUpperCase();

  ctx.save();
  ctx.globalAlpha = masterAlpha;

  // 2. Soft Center Scrim Vignette (so Shiva artwork is still visible behind while text pops)
  const scrimGrad = ctx.createRadialGradient(cx, cy, minDim * 0.08, cx, cy, minDim * 0.65);
  scrimGrad.addColorStop(0, 'rgba(4, 6, 14, 0.76)');
  scrimGrad.addColorStop(0.5, 'rgba(4, 6, 14, 0.48)');
  scrimGrad.addColorStop(1, 'rgba(4, 6, 14, 0)');
  ctx.fillStyle = scrimGrad;
  ctx.fillRect(0, 0, width, height);

  // Apply subtle scale-up
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(introScale, introScale);
  ctx.translate(-cx, -cy);

  // 3. Floating Stardust Particles
  const particleCount = 20;
  for (let i = 0; i < particleCount; i++) {
    const seed = i * 43.17;
    const px = ((Math.sin(seed * 1.7) * 0.5 + 0.5) * 0.7 + 0.15) * width;
    const py = cy + Math.sin(seed * 2.3 + clampedElapsed * 1.5) * (minDim * 0.28);
    const size = 1.2 + (i % 2) * 1.0;
    const pAlpha = 0.4 + 0.4 * Math.sin(clampedElapsed * 3.5 + i);

    ctx.save();
    ctx.globalAlpha = masterAlpha * pAlpha;
    ctx.fillStyle = i % 2 === 0 ? '#FDE68A' : '#38BDF8';
    ctx.shadowColor = i % 2 === 0 ? '#F59E0B' : '#0284C7';
    ctx.shadowBlur = 6;
    ctx.beginPath();
    ctx.arc(px, py, size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 4. Top Glowing Badge: "🔱 SHIVA FREQUENCY PRESENTS"
  const badgeY = height * 0.37;
  const badgeSize = Math.round(minDim * 0.038); // ~27px on 720p (range 24-28px)

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `800 ${badgeSize}px "Cinzel", Georgia, serif`;
  ctx.shadowColor = 'rgba(6, 182, 212, 0.9)';
  ctx.shadowBlur = 14;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 2;

  const badgeGrad = ctx.createLinearGradient(
    cx - width * 0.35,
    badgeY,
    cx + width * 0.35,
    badgeY
  );
  badgeGrad.addColorStop(0, '#38BDF8'); // Celestial Cyan
  badgeGrad.addColorStop(0.5, '#FFFFFF'); // Pure White
  badgeGrad.addColorStop(1, '#FBBF24'); // Sacred Gold
  ctx.fillStyle = badgeGrad;

  const badgeStr = 'SHIVA FREQUENCY PRESENTS';
  const badgeTextW = Math.min(width * 0.78, ctx.measureText(badgeStr).width);
  ctx.fillText(badgeStr, cx, badgeY, width * 0.78);
  const iconSize = Math.max(16, Math.round(badgeSize * 0.95));
  const iconOffset = badgeTextW * 0.5 + iconSize * 0.9;
  drawVectorTrishulIcon(ctx, cx - iconOffset, badgeY, iconSize, '#38BDF8');
  drawVectorTrishulIcon(ctx, cx + iconOffset, badgeY, iconSize, '#FBBF24');
  ctx.restore();

  // 5. Expanding Golden Divider Line with Center Sacred Diamond
  const dividerY = height * 0.435;
  const maxDividerWidth = minDim * 0.54;
  const curDividerWidth = maxDividerWidth * dividerEase;

  if (curDividerWidth > 4) {
    ctx.save();
    const lineGrad = ctx.createLinearGradient(
      cx - curDividerWidth * 0.5,
      dividerY,
      cx + curDividerWidth * 0.5,
      dividerY
    );
    lineGrad.addColorStop(0, 'rgba(245, 158, 11, 0)');
    lineGrad.addColorStop(0.2, 'rgba(245, 158, 11, 0.85)');
    lineGrad.addColorStop(0.5, '#FEF08A');
    lineGrad.addColorStop(0.8, 'rgba(245, 158, 11, 0.85)');
    lineGrad.addColorStop(1, 'rgba(245, 158, 11, 0)');

    ctx.strokeStyle = lineGrad;
    ctx.lineWidth = 2.5;
    ctx.shadowColor = 'rgba(245, 158, 11, 0.8)';
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.moveTo(cx - curDividerWidth * 0.5, dividerY);
    ctx.lineTo(cx + curDividerWidth * 0.5, dividerY);
    ctx.stroke();

    // Center sacred glowing diamond
    ctx.fillStyle = '#FEF08A';
    ctx.shadowColor = '#F59E0B';
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.moveTo(cx, dividerY - 4);
    ctx.lineTo(cx + 4, dividerY);
    ctx.lineTo(cx, dividerY + 4);
    ctx.lineTo(cx - 4, dividerY);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // 6. Center-Lower Bold Display Title: Song's Main Topic (or "ॐ HAR HAR MAHADEV ॐ")
  const titleY = height * 0.515;
  const titleSize = Math.round(minDim * 0.065); // ~47px on 720p (range 42-50px)

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `800 ${titleSize}px "Cinzel", Georgia, serif`;
  ctx.shadowColor = 'rgba(0, 0, 0, 0.96)';
  ctx.shadowBlur = 20;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 4;

  const titleGrad = ctx.createLinearGradient(
    cx - width * 0.4,
    titleY,
    cx + width * 0.4,
    titleY
  );
  titleGrad.addColorStop(0, '#FDE68A');
  titleGrad.addColorStop(0.5, '#FFFFFF');
  titleGrad.addColorStop(1, '#F59E0B');
  ctx.fillStyle = titleGrad;

  ctx.fillText(cleanTitle, cx, titleY, width * 0.88);
  ctx.restore();

  // 7. Subtle Sacred Resonance Subtitle Tag
  const tagY = height * 0.605;
  const tagSize = Math.round(minDim * 0.024);

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 ${tagSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.shadowColor = 'rgba(6, 182, 212, 0.8)';
  ctx.shadowBlur = 10;
  ctx.fillStyle = '#93C5FD';

  const tagText = '432Hz · SACRED COSMIC SOUND · DIVINE RESONANCE';
  const trackedTag = tagText.split('').join('\u200A');
  ctx.fillText(trackedTag, cx, tagY, width * 0.84);
  ctx.restore();

  ctx.restore(); // Restore scale
  ctx.restore(); // Restore master save
}
