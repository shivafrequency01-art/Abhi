import { MOOD_PRESETS } from '../presets/moodPresets';
import {
  AudioMetrics,
  GeometryMotif,
  MoodPreset,
  ShivaAssetPackEngine,
  ShivaAssetSelection,
  StudioSettings,
} from '../types/studio';
import { getEvolvedSceneBlend, renderDivineScene } from '../utils/divineScenes';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  life: number;
  maxLife: number;
  colorIndex: 0 | 1 | 2;
  angle: number;
  radius: number;
}

interface WarpStar {
  x: number; // normalized -1..1
  y: number; // normalized -1..1
  z: number; // 0.05..1
  pz: number;
  size: number;
}

interface Shockwave {
  radius: number;
  maxRadius: number;
  alpha: number;
  lineWidth: number;
  color: string;
}

interface LightningBolt {
  points: Array<{ x: number; y: number }>;
  alpha: number;
}

interface ResolvedPalette {
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  bgGradientTop: string;
  bgGradientBottom: string;
}

const MAX_PARTICLES = 180;
const WARP_STAR_COUNT = 110;
const SMOOTH_BINS = 220;

export class ShivaVisualizerEngine {
  private particles: Particle[] = [];
  private warpStars: WarpStar[] = [];
  private shockwaves: Shockwave[] = [];
  private lightningBolts: LightningBolt[] = [];

  private smoothBins = new Float32Array(SMOOTH_BINS);
  private mandalaAngle = 0;
  private godRayAngle = 0;
  private lastBeatTime = 0;
  private lastLightningTime = 0;
  private smoothBass = 0;
  private smoothMid = 0;
  private smoothTreble = 0;
  private prevBass = 0;
  private shakeEnergy = 0;
  private chromaticEnergy = 0;
  private shakeX = 0;
  private shakeY = 0;

  private customBgImages: HTMLImageElement[] = [];
  private emblemImage: HTMLImageElement | null = null;
  private assetPack: ShivaAssetPackEngine | null = null;
  private assetPackSelection: ShivaAssetSelection | null = null;

  // Cached offscreen glow sprites to avoid expensive per-frame shadowBlur
  private spriteKey = '';
  private glowSprites: HTMLCanvasElement[] = [];

  // Cached offscreen vignette/tint, god rays, bar gradient, and typography plates
  private overlayCacheKey = '';
  private overlayCacheCanvas: HTMLCanvasElement | null = null;
  private godRaysCacheKey = '';
  private godRaysCacheCanvas: HTMLCanvasElement | null = null;
  private godRaysCacheSize = 0;
  private barsGradKey = '';
  private barsGradCache: CanvasGradient | null = null;
  private titleCacheKey = '';
  private titleCacheCanvas: HTMLCanvasElement | null = null;
  private titleCacheTop = 0;
  private mantraCacheKey = '';
  private mantraCacheCanvas: HTMLCanvasElement | null = null;
  private mantraCacheTop = 0;

  constructor() {
    for (let i = 0; i < WARP_STAR_COUNT; i++) {
      const z = 0.08 + Math.random() * 0.92;
      this.warpStars.push({
        x: (Math.random() - 0.5) * 2,
        y: (Math.random() - 0.5) * 2,
        z,
        pz: z,
        size: 0.9 + Math.random() * 1.8,
      });
    }
  }

  public setCustomBackgroundImages(images: HTMLImageElement[]): void {
    this.customBgImages = images;
  }

  public setEmblemImage(img: HTMLImageElement | null): void {
    this.emblemImage = img;
  }

  public setAssetPack(
    pack: ShivaAssetPackEngine | null,
    selection: ShivaAssetSelection | null
  ): void {
    this.assetPack = pack;
    this.assetPackSelection = selection;
  }

  private resolvePalette(preset: MoodPreset, settings: StudioSettings): ResolvedPalette {
    if (settings.customPalette) {
      return settings.customPalette;
    }
    return {
      primaryColor: preset.primaryColor,
      secondaryColor: preset.secondaryColor,
      accentColor: preset.accentColor,
      bgGradientTop: preset.bgGradientTop,
      bgGradientBottom: preset.bgGradientBottom,
    };
  }

  private ensureGlowSprites(palette: ResolvedPalette): void {
    const key = `${palette.primaryColor}|${palette.secondaryColor}|${palette.accentColor}`;
    if (key === this.spriteKey && this.glowSprites.length === 3) return;

    this.spriteKey = key;
    const colors = [palette.primaryColor, palette.secondaryColor, palette.accentColor];
    this.glowSprites = colors.map((hex) => {
      const c = document.createElement('canvas');
      c.width = 48;
      c.height = 48;
      const gCtx = c.getContext('2d');
      if (gCtx) {
        const grad = gCtx.createRadialGradient(24, 24, 1, 24, 24, 24);
        grad.addColorStop(0, '#FFFFFF');
        grad.addColorStop(0.24, this.hexToRgba(hex, 0.95));
        grad.addColorStop(0.55, this.hexToRgba(hex, 0.36));
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        gCtx.fillStyle = grad;
        gCtx.fillRect(0, 0, 48, 48);
      }
      return c;
    });
  }

  public renderFrame(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    timeSec: number,
    freqData: Uint8Array,
    timeData: Uint8Array,
    rawMetrics: AudioMetrics,
    settings: StudioSettings,
    dt: number,
    trackProgress01 = 0
  ): void {
    const preset = MOOD_PRESETS[settings.presetId];
    const palette = this.resolvePalette(preset, settings);
    this.ensureGlowSprites(palette);

    const clampedDt = Math.min(0.05, Math.max(0.001, dt));

    const frameFactor = 1 - Math.exp(-clampedDt * 18);
    this.smoothBass += (rawMetrics.bass - this.smoothBass) * frameFactor;
    this.smoothMid += (rawMetrics.mid - this.smoothMid) * frameFactor;
    this.smoothTreble += (rawMetrics.treble - this.smoothTreble) * frameFactor;

    const attack = 1 - Math.exp(-clampedDt * 28);
    const decay = 1 - Math.exp(-clampedDt * 11);
    const binLimit = Math.min(SMOOTH_BINS, freqData.length);
    for (let i = 0; i < binLimit; i++) {
      const target = freqData[i] / 255;
      const cur = this.smoothBins[i];
      this.smoothBins[i] = cur + (target - cur) * (target > cur ? attack : decay);
    }

    const bassForce = this.smoothBass * settings.bassPulseIntensity;
    const minDim = Math.min(width, height);
    const cx = width * 0.5;
    const cy = height < width ? height * 0.43 : height * 0.42;

    // Beat / transient detection
    const nowMs = performance.now();
    const bassSpike = rawMetrics.bass - this.prevBass;
    this.prevBass = rawMetrics.bass;

    if (
      (rawMetrics.bass > preset.beatThreshold || bassSpike > 0.14) &&
      nowMs - this.lastBeatTime > 200 &&
      rawMetrics.bass > 0.28
    ) {
      this.lastBeatTime = nowMs;
      this.shakeEnergy = Math.min(1.45, (rawMetrics.bass - preset.beatThreshold * 0.65) * 1.45);
      this.chromaticEnergy = 1.0;
      this.shockwaves.push({
        radius: minDim * 0.14,
        maxRadius: Math.max(width, height) * 0.65,
        alpha: 0.88,
        lineWidth: 2.5 + bassForce * 2.8,
        color: this.shockwaves.length % 2 === 0 ? palette.primaryColor : palette.accentColor,
      });
    }

    if (
      preset.lightningEnabled &&
      (rawMetrics.treble > 0.56 || bassSpike > 0.18) &&
      nowMs - this.lastLightningTime > 320
    ) {
      this.lastLightningTime = nowMs;
      this.spawnLightning(width, height);
    }

    // Smooth damped harmonic recoil & chromatic decay
    this.shakeEnergy *= Math.exp(-clampedDt * 12);
    this.chromaticEnergy *= Math.exp(-clampedDt * 9);
    const shakePx = this.shakeEnergy * 16 * preset.cameraShakeAmount * settings.bassPulseIntensity;
    this.shakeX = Math.sin(timeSec * 36) * shakePx;
    this.shakeY = Math.cos(timeSec * 29) * shakePx * 0.75;

    ctx.save();
    ctx.clearRect(0, 0, width, height);

    const hasAssetPack = Boolean(this.assetPack && this.assetPackSelection);

    if (hasAssetPack && this.assetPack && this.assetPackSelection) {
      this.assetPack.renderCompositeFrame(
        ctx,
        width,
        height,
        this.assetPackSelection,
        {
          bass: this.smoothBass,
          mid: this.smoothMid,
          treble: this.smoothTreble,
        },
        timeSec
      );
    } else {
      // 1. Multi-Background Ken Burns Crossfade + 8 Beat-Reactive Divine Canvas Scenes
      this.drawBackgroundAndDivineScene(
        ctx,
        width,
        height,
        cx,
        cy,
        minDim,
        timeSec,
        rawMetrics,
        bassForce,
        Math.max(0, bassSpike),
        palette,
        settings,
        trackProgress01
      );
    }

    // 2. 3D Cosmic Warp Tunnel (Starfield Z-Depth)
    if (settings.enableWarpTunnel) {
      this.updateAndDrawWarpTunnel(ctx, width, height, cx, cy, clampedDt, palette, bassForce);
    }

    // Apply smooth camera recoil to reactive foreground layers
    ctx.save();
    ctx.translate(this.shakeX, this.shakeY);

    if (!hasAssetPack) {
      // 3. Volumetric God Rays behind Center Geometry
      if (settings.enableGodRays) {
        this.godRayAngle += clampedDt * (0.14 + this.smoothMid * 0.35);
        this.drawVolumetricGodRays(ctx, cx, cy, minDim, palette, settings, bassForce);
      }

      // 4. Dynamic Sacred Geometry Motif
      this.mandalaAngle += clampedDt * preset.mandalaSpeed * (1 + this.smoothMid * 1.35);
      this.drawSacredGeometry(
        ctx,
        cx,
        cy,
        minDim,
        timeSec,
        palette,
        settings,
        bassForce,
        settings.geometryMotif
      );

      // Optional Center Emblem / Channel Logo inside the Mandala Bindu
      if (this.emblemImage && this.emblemImage.complete && this.emblemImage.naturalWidth > 0) {
        this.drawCenterEmblem(ctx, cx, cy, minDim, bassForce, palette);
      }

      if (this.lightningBolts.length > 0) {
        this.updateAndDrawLightning(ctx, clampedDt, palette, settings);
      }

      // 5. Fast Cached-Sprite Particle System
      this.updateAndDrawParticles(ctx, width, height, cx, cy, clampedDt, preset, palette, settings, bassForce);
    }

    // 6. Expanding Circular Shockwave Rings + Chromatic Drop Pulse
    this.updateAndDrawShockwaves(ctx, cx, cy, clampedDt, settings);

    if (settings.enableChromaticDrop && this.chromaticEnergy > 0.04) {
      this.drawChromaticDropRing(ctx, cx, cy, minDim, palette, bassForce);
    }

    // 7. Smooth Audio Visualizer
    this.drawVisualizer(
      ctx,
      width,
      height,
      cx,
      cy,
      minDim,
      timeData,
      palette,
      settings,
      bassForce
    );

    ctx.restore(); // End recoil transform

    // 8. Cinematic Reactive Frame Border
    if (settings.enableReactiveFrame) {
      this.drawReactiveFrame(ctx, width, height, minDim, palette, bassForce, settings);
    }

    // 9. Crisp Typography + Mantra Overlay
    if (settings.showOverlay) {
      this.drawTypographyOverlay(ctx, width, height, minDim, timeSec, palette, settings, bassForce);
    }

    ctx.restore();
  }

  private drawKenBurnsImage(
    ctx: CanvasRenderingContext2D,
    img: HTMLImageElement,
    width: number,
    height: number,
    imageIndex: number,
    slotProgress: number,
    bassForce: number,
    alpha: number
  ): void {
    const mediaW = img.naturalWidth;
    const mediaH = img.naturalHeight;
    if (!mediaW || !mediaH || alpha <= 0.005) return;

    const baseScale = Math.max(width / mediaW, height / mediaH);
    const kenBurnsZoom = 1.04 + slotProgress * 0.09 + Math.min(0.08, bassForce * 0.04);
    const drawW = mediaW * baseScale * kenBurnsZoom;
    const drawH = mediaH * baseScale * kenBurnsZoom;

    const panDirX = imageIndex % 2 === 0 ? 1 : -1;
    const panDirY = imageIndex % 3 === 0 ? 1 : -1;
    const maxPanX = Math.max(0, (drawW - width) * 0.42);
    const maxPanY = Math.max(0, (drawH - height) * 0.42);
    const panProgress = slotProgress - 0.5;
    const drawX = (width - drawW) * 0.5 + panDirX * panProgress * maxPanX + this.shakeX * 0.4;
    const drawY = (height - drawH) * 0.5 + panDirY * panProgress * maxPanY + this.shakeY * 0.4;

    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.drawImage(img, drawX, drawY, drawW, drawH);
    ctx.restore();
  }

  private drawBackgroundAndDivineScene(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    cx: number,
    cy: number,
    minDim: number,
    timeSec: number,
    metrics: AudioMetrics,
    bassForce: number,
    beatSpike: number,
    palette: ResolvedPalette,
    settings: StudioSettings,
    trackProgress01: number
  ): void {
    const readyCustomImages = this.customBgImages.filter(
      (img) => img && img.complete && img.naturalWidth > 0
    );
    const hasCustomBackgrounds = readyCustomImages.length > 0;

    if (hasCustomBackgrounds) {
      const slotSec = 9.0;
      const fadeSec = 1.8;
      const totalPos = Math.max(0, timeSec) / slotSec;
      const slotIndex = Math.floor(totalPos);
      const localSec = (totalPos - slotIndex) * slotSec;
      const slotProgress = localSec / slotSec;

      const idxA = slotIndex % readyCustomImages.length;
      const idxB = (idxA + 1) % readyCustomImages.length;
      const crossfadeAlpha =
        readyCustomImages.length > 1 && localSec > slotSec - fadeSec
          ? (localSec - (slotSec - fadeSec)) / fadeSec
          : 0;

      this.drawKenBurnsImage(
        ctx,
        readyCustomImages[idxA],
        width,
        height,
        idxA,
        slotProgress,
        bassForce,
        1 - crossfadeAlpha
      );
      if (crossfadeAlpha > 0.005 && readyCustomImages.length > 1) {
        this.drawKenBurnsImage(
          ctx,
          readyCustomImages[idxB],
          width,
          height,
          idxB,
          Math.max(0, (localSec - (slotSec - fadeSec)) / slotSec),
          bassForce,
          crossfadeAlpha
        );
      }
    }

    // Cached radial scrim + edge vignette
    const overlayKey = `${width}x${height}|${palette.bgGradientTop}|${hasCustomBackgrounds ? 1 : 0}`;
    if (overlayKey !== this.overlayCacheKey || !this.overlayCacheCanvas) {
      this.overlayCacheKey = overlayKey;
      const oc = this.overlayCacheCanvas || document.createElement('canvas');
      oc.width = width;
      oc.height = height;
      const oCtx = oc.getContext('2d');
      if (oCtx) {
        oCtx.clearRect(0, 0, width, height);
        if (hasCustomBackgrounds) {
          const tint = oCtx.createRadialGradient(
            cx,
            cy,
            minDim * 0.08,
            cx,
            cy,
            Math.max(width, height) * 0.72
          );
          tint.addColorStop(0, this.hexToRgba(palette.bgGradientTop, 0.3));
          tint.addColorStop(0.6, 'rgba(7, 9, 15, 0.52)');
          tint.addColorStop(1, 'rgba(4, 6, 12, 0.85)');
          oCtx.fillStyle = tint;
          oCtx.fillRect(0, 0, width, height);
        }

        const vignette = oCtx.createRadialGradient(
          cx,
          cy,
          minDim * 0.24,
          cx,
          cy,
          Math.max(width, height) * 0.78
        );
        vignette.addColorStop(0, 'rgba(0,0,0,0)');
        vignette.addColorStop(1, 'rgba(3, 5, 10, 0.68)');
        oCtx.fillStyle = vignette;
        oCtx.fillRect(0, 0, width, height);
      }
      this.overlayCacheCanvas = oc;
    }

    if (hasCustomBackgrounds) {
      ctx.drawImage(this.overlayCacheCanvas, 0, 0);
    }

    // Render active Divine Scene (with Auto-Evolve smooth crossfades across track progression)
    const primarySceneId =
      settings.sceneMode === 'auto' ? settings.resolvedSceneId : settings.sceneMode;
    const { sceneA, sceneB, blendB } = getEvolvedSceneBlend(
      primarySceneId,
      trackProgress01,
      settings.autoEvolveScenes
    );

    renderDivineScene({
      ctx,
      width,
      height,
      cx,
      cy,
      minDim,
      timeSec,
      sceneId: sceneA,
      metrics,
      bassForce,
      beatSpike,
      glowStrength: settings.glowStrength,
      alpha: hasCustomBackgrounds ? 1 - blendB : 1,
      transparentBackdrop: hasCustomBackgrounds,
    });

    if (blendB > 0.005 && sceneB !== sceneA) {
      renderDivineScene({
        ctx,
        width,
        height,
        cx,
        cy,
        minDim,
        timeSec,
        sceneId: sceneB,
        metrics,
        bassForce,
        beatSpike,
        glowStrength: settings.glowStrength,
        alpha: blendB,
        transparentBackdrop: hasCustomBackgrounds,
      });
    }

    if (!hasCustomBackgrounds) {
      ctx.drawImage(this.overlayCacheCanvas, 0, 0);
    }
  }

  private updateAndDrawWarpTunnel(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    cx: number,
    cy: number,
    dt: number,
    palette: ResolvedPalette,
    bassForce: number
  ): void {
    const speed = dt * (0.28 + bassForce * 0.95);
    const fov = Math.min(width, height) * 0.72;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';

    for (let i = 0; i < this.warpStars.length; i++) {
      const s = this.warpStars[i];
      s.pz = s.z;
      s.z -= speed;

      if (s.z <= 0.04) {
        s.x = (Math.random() - 0.5) * 2;
        s.y = (Math.random() - 0.5) * 2;
        s.z = 1.0;
        s.pz = 1.0;
        continue;
      }

      const sx = cx + (s.x / s.z) * fov;
      const sy = cy + (s.y / s.z) * fov;
      const px = cx + (s.x / s.pz) * fov;
      const py = cy + (s.y / s.pz) * fov;

      if (sx < -40 || sx > width + 40 || sy < -40 || sy > height + 40) {
        s.z = 1.0;
        s.pz = 1.0;
        continue;
      }

      const depthAlpha = (1 - s.z) * (0.45 + this.smoothTreble * 0.45);
      ctx.strokeStyle =
        i % 3 === 0
          ? this.hexToRgba(palette.accentColor, depthAlpha)
          : this.hexToRgba(palette.secondaryColor, depthAlpha * 0.8);
      ctx.lineWidth = Math.max(1, s.size * (1.4 - s.z));
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(sx, sy);
      ctx.stroke();
    }

    ctx.restore();
  }

  private drawVolumetricGodRays(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    minDim: number,
    palette: ResolvedPalette,
    settings: StudioSettings,
    bassForce: number
  ): void {
    const baseAlpha = Math.min(0.24, (0.06 + bassForce * 0.08) * settings.glowStrength);
    if (baseAlpha <= 0.01) return;

    const size = Math.round(minDim * 1.8);
    const cacheKey = `${size}|${palette.primaryColor}|${palette.accentColor}`;
    if (cacheKey !== this.godRaysCacheKey || !this.godRaysCacheCanvas) {
      this.godRaysCacheKey = cacheKey;
      this.godRaysCacheSize = size;
      const gc = this.godRaysCacheCanvas || document.createElement('canvas');
      gc.width = size;
      gc.height = size;
      const gCtx = gc.getContext('2d');
      if (gCtx) {
        const half = size * 0.5;
        const maxLen = half * 0.96;
        const rayCount = 10;
        gCtx.clearRect(0, 0, size, size);
        gCtx.save();
        gCtx.translate(half, half);
        gCtx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < rayCount; i++) {
          const a = (i / rayCount) * Math.PI * 2;
          const spread = 0.085 + (i % 2) * 0.035;
          const grad = gCtx.createRadialGradient(0, 0, minDim * 0.06, 0, 0, maxLen);
          const col = i % 2 === 0 ? palette.primaryColor : palette.accentColor;
          grad.addColorStop(0, this.hexToRgba(col, 0.35));
          grad.addColorStop(0.5, this.hexToRgba(col, 0.11));
          grad.addColorStop(1, 'rgba(0,0,0,0)');
          gCtx.fillStyle = grad;
          gCtx.beginPath();
          gCtx.moveTo(0, 0);
          gCtx.lineTo(Math.cos(a - spread) * maxLen, Math.sin(a - spread) * maxLen);
          gCtx.lineTo(Math.cos(a + spread) * maxLen, Math.sin(a + spread) * maxLen);
          gCtx.closePath();
          gCtx.fill();
        }
        gCtx.restore();
      }
      this.godRaysCacheCanvas = gc;
    }

    const scale = 0.96 + bassForce * 0.24;
    const drawSize = this.godRaysCacheSize * scale;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(this.godRayAngle);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = Math.min(1, baseAlpha / 0.24);
    ctx.drawImage(this.godRaysCacheCanvas, -drawSize * 0.5, -drawSize * 0.5, drawSize, drawSize);
    ctx.restore();
  }

  private drawCenterEmblem(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    minDim: number,
    bassForce: number,
    palette: ResolvedPalette
  ): void {
    if (!this.emblemImage) return;
    const radius = minDim * (0.085 + bassForce * 0.014);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.clip();

    const imgW = this.emblemImage.naturalWidth;
    const imgH = this.emblemImage.naturalHeight;
    const scale = Math.max((radius * 2) / imgW, (radius * 2) / imgH);
    ctx.drawImage(
      this.emblemImage,
      (-imgW * scale) / 2,
      (-imgH * scale) / 2,
      imgW * scale,
      imgH * scale
    );
    ctx.restore();

    ctx.save();
    ctx.translate(cx, cy);
    ctx.strokeStyle = this.hexToRgba(palette.accentColor, 0.8);
    ctx.lineWidth = Math.max(2, minDim * 0.0028);
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  private drawChromaticDropRing(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    minDim: number,
    palette: ResolvedPalette,
    bassForce: number
  ): void {
    const r = minDim * (0.22 + (1 - this.chromaticEnergy) * 0.25 + bassForce * 0.03);
    const offset = this.chromaticEnergy * minDim * 0.014;
    const alpha = this.chromaticEnergy * 0.52;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineWidth = Math.max(2, minDim * 0.003);

    ctx.strokeStyle = this.hexToRgba(palette.primaryColor, alpha);
    ctx.beginPath();
    ctx.arc(cx - offset, cy, r, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = this.hexToRgba('#00F0FF', alpha);
    ctx.beginPath();
    ctx.arc(cx + offset, cy, r, 0, Math.PI * 2);
    ctx.stroke();

    ctx.restore();
  }

  private drawReactiveFrame(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    minDim: number,
    palette: ResolvedPalette,
    bassForce: number,
    settings: StudioSettings
  ): void {
    const pad = minDim * 0.024;
    const len = minDim * 0.055;
    const alpha = Math.min(0.9, 0.28 + bassForce * 0.45 * settings.glowStrength);

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = this.hexToRgba(palette.accentColor, alpha);
    ctx.lineWidth = Math.max(2, minDim * 0.0025);
    ctx.lineCap = 'square';

    ctx.beginPath();
    // Top-left
    ctx.moveTo(pad, pad + len);
    ctx.lineTo(pad, pad);
    ctx.lineTo(pad + len, pad);
    // Top-right
    ctx.moveTo(width - pad - len, pad);
    ctx.lineTo(width - pad, pad);
    ctx.lineTo(width - pad, pad + len);
    // Bottom-left
    ctx.moveTo(pad, height - pad - len);
    ctx.lineTo(pad, height - pad);
    ctx.lineTo(pad + len, height - pad);
    // Bottom-right
    ctx.moveTo(width - pad - len, height - pad);
    ctx.lineTo(width - pad, height - pad);
    ctx.lineTo(width - pad, height - pad - len);
    ctx.stroke();

    ctx.restore();
  }

  private drawSacredGeometry(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    minDim: number,
    timeSec: number,
    palette: ResolvedPalette,
    settings: StudioSettings,
    bassForce: number,
    motif: GeometryMotif
  ): void {
    const baseRadius = minDim * (0.19 + bassForce * 0.03);
    const glowAlpha = Math.min(0.45, 0.16 * settings.glowStrength);

    ctx.save();
    ctx.translate(cx, cy);
    ctx.globalCompositeOperation = 'lighter';

    const aura = ctx.createRadialGradient(0, 0, baseRadius * 0.08, 0, 0, baseRadius * 1.45);
    aura.addColorStop(0, this.hexToRgba(palette.primaryColor, 0.22 + bassForce * 0.14));
    aura.addColorStop(0.55, this.hexToRgba(palette.secondaryColor, 0.08));
    aura.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, baseRadius * 1.45, 0, Math.PI * 2);
    ctx.fill();

    const coreWidth = Math.max(1.4, minDim * 0.0022);
    const haloWidth = coreWidth * 4.2;

    const strokeWithGlow = (color: string, alpha: number, drawPath: () => void) => {
      if (settings.glowStrength > 0.1) {
        ctx.strokeStyle = this.hexToRgba(color, alpha * glowAlpha);
        ctx.lineWidth = haloWidth;
        ctx.beginPath();
        drawPath();
        ctx.stroke();
      }
      ctx.strokeStyle = this.hexToRgba(color, alpha);
      ctx.lineWidth = coreWidth;
      ctx.beginPath();
      drawPath();
      ctx.stroke();
    };

    if (motif === 'trishul-lotus') {
      strokeWithGlow(palette.accentColor, 0.35 + this.smoothMid * 0.3, () => {
        const s = baseRadius * 1.1;
        ctx.moveTo(0, -s * 0.95);
        ctx.lineTo(0, s * 0.85);
        ctx.moveTo(0, -s * 1.05);
        ctx.lineTo(-s * 0.07, -s * 0.8);
        ctx.lineTo(0, -s * 0.86);
        ctx.lineTo(s * 0.07, -s * 0.8);
        ctx.closePath();
        for (const dir of [-1, 1]) {
          ctx.moveTo(0, -s * 0.25);
          ctx.bezierCurveTo(dir * s * 0.36, -s * 0.28, dir * s * 0.42, -s * 0.58, dir * s * 0.28, -s * 0.8);
        }
      });

      ctx.save();
      ctx.rotate(this.mandalaAngle);
      strokeWithGlow(palette.primaryColor, 0.45 + this.smoothMid * 0.35, () => {
        const petals = 12;
        for (let i = 0; i < petals; i++) {
          const a = (i / petals) * Math.PI * 2;
          const cos = Math.cos(a);
          const sin = Math.sin(a);
          const perpX = -sin;
          const perpY = cos;
          const r0 = baseRadius * 0.48;
          const r1 = baseRadius * 0.98;
          const w = baseRadius * 0.2;
          ctx.moveTo(cos * r0, sin * r0);
          ctx.quadraticCurveTo(
            cos * baseRadius * 0.78 + perpX * w,
            sin * baseRadius * 0.78 + perpY * w,
            cos * r1,
            sin * r1
          );
          ctx.quadraticCurveTo(
            cos * baseRadius * 0.78 - perpX * w,
            sin * baseRadius * 0.78 - perpY * w,
            cos * r0,
            sin * r0
          );
        }
      });
      ctx.restore();
    } else if (motif === 'sri-yantra') {
      ctx.save();
      ctx.rotate(this.mandalaAngle * 0.85);
      strokeWithGlow(palette.primaryColor, 0.52 + this.smoothMid * 0.35, () => {
        for (let t = 0; t < 4; t++) {
          const r = baseRadius * (0.42 + t * 0.13);
          const offset = t % 2 === 0 ? 0 : Math.PI;
          for (let v = 0; v < 3; v++) {
            const ang = offset + (v * Math.PI * 2) / 3 - Math.PI / 2;
            const px = Math.cos(ang) * r;
            const py = Math.sin(ang) * r;
            if (v === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
        }
      });
      ctx.restore();

      ctx.save();
      ctx.rotate(-this.mandalaAngle * 1.15);
      strokeWithGlow(palette.secondaryColor, 0.45 + this.smoothTreble * 0.3, () => {
        for (let t = 0; t < 3; t++) {
          const r = baseRadius * (0.5 + t * 0.16);
          const offset = (t % 2 === 0 ? Math.PI : 0) + Math.PI / 6;
          for (let v = 0; v < 3; v++) {
            const ang = offset + (v * Math.PI * 2) / 3;
            const px = Math.cos(ang) * r;
            const py = Math.sin(ang) * r;
            if (v === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
        }
      });
      ctx.restore();
    } else if (motif === 'damaru-vortex') {
      ctx.save();
      ctx.rotate(this.mandalaAngle * 0.6);
      strokeWithGlow(palette.primaryColor, 0.55 + bassForce * 0.3, () => {
        const s = baseRadius * 0.95;
        ctx.moveTo(-s * 0.58, -s * 0.78);
        ctx.lineTo(s * 0.58, -s * 0.78);
        ctx.lineTo(-s * 0.58, s * 0.78);
        ctx.lineTo(s * 0.58, s * 0.78);
        ctx.closePath();
      });
      ctx.restore();

      ctx.save();
      ctx.rotate(-this.mandalaAngle * 1.6);
      strokeWithGlow(palette.secondaryColor, 0.48 + this.smoothMid * 0.35, () => {
        for (let arm = 0; arm < 6; arm++) {
          const baseA = (arm / 6) * Math.PI * 2;
          ctx.arc(0, 0, baseRadius * (0.45 + (arm % 2) * 0.22), baseA, baseA + Math.PI * 0.45);
        }
      });
      ctx.restore();
    } else if (motif === 'kailash-chakra') {
      ctx.save();
      ctx.rotate(this.mandalaAngle * 0.5);
      strokeWithGlow(palette.primaryColor, 0.5 + this.smoothMid * 0.3, () => {
        const spokes = 16;
        const innerR = baseRadius * 0.28;
        const outerR = baseRadius * 0.92;
        ctx.arc(0, 0, outerR, 0, Math.PI * 2);
        ctx.moveTo(innerR, 0);
        ctx.arc(0, 0, innerR, 0, Math.PI * 2);
        for (let i = 0; i < spokes; i++) {
          const a = (i / spokes) * Math.PI * 2;
          ctx.moveTo(Math.cos(a) * innerR, Math.sin(a) * innerR);
          ctx.lineTo(Math.cos(a) * outerR, Math.sin(a) * outerR);
        }
      });
      ctx.restore();

      const wavePulse = 0.72 + Math.sin(timeSec * 2.2) * 0.06 + bassForce * 0.1;
      strokeWithGlow(palette.secondaryColor, 0.42, () => {
        ctx.arc(0, 0, baseRadius * wavePulse, 0, Math.PI * 2);
      });
    } else {
      ctx.save();
      ctx.rotate(this.mandalaAngle);
      strokeWithGlow(palette.primaryColor, 0.52 + this.smoothMid * 0.35, () => {
        ctx.ellipse(0, 0, baseRadius * 1.02, baseRadius * 0.42, 0, 0, Math.PI * 2);
        ctx.moveTo(baseRadius * 0.42, 0);
        ctx.ellipse(0, 0, baseRadius * 1.02, baseRadius * 0.42, Math.PI / 3, 0, Math.PI * 2);
        ctx.moveTo(baseRadius * 0.42, 0);
        ctx.ellipse(0, 0, baseRadius * 1.02, baseRadius * 0.42, (Math.PI * 2) / 3, 0, Math.PI * 2);
      });
      ctx.restore();

      ctx.save();
      ctx.rotate(-this.mandalaAngle * 0.7);
      strokeWithGlow(palette.secondaryColor, 0.42 + this.smoothTreble * 0.35, () => {
        const rays = 8;
        for (let i = 0; i < rays; i++) {
          const a = (i / rays) * Math.PI * 2;
          ctx.moveTo(Math.cos(a) * baseRadius * 0.25, Math.sin(a) * baseRadius * 0.25);
          ctx.lineTo(Math.cos(a) * baseRadius * 0.95, Math.sin(a) * baseRadius * 0.95);
        }
      });
      ctx.restore();
    }

    // Inner sacred bindu ring
    strokeWithGlow(palette.accentColor, 0.65, () => {
      ctx.arc(0, 0, baseRadius * 0.22 * (1 + bassForce * 0.14), 0, Math.PI * 2);
    });

    ctx.restore();
  }

  private spawnLightning(width: number, height: number): void {
    const startX = width * (0.15 + Math.random() * 0.7);
    const points: Array<{ x: number; y: number }> = [{ x: startX, y: 0 }];
    let curX = startX;
    let curY = 0;
    const segments = 8;
    for (let i = 1; i <= segments; i++) {
      curX += (Math.random() - 0.5) * width * 0.12;
      curY = (i / segments) * height * (0.45 + Math.random() * 0.35);
      points.push({ x: curX, y: curY });
    }
    this.lightningBolts.push({ points, alpha: 0.95 });
  }

  private updateAndDrawLightning(
    ctx: CanvasRenderingContext2D,
    dt: number,
    palette: ResolvedPalette,
    settings: StudioSettings
  ): void {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = this.lightningBolts.length - 1; i >= 0; i--) {
      const bolt = this.lightningBolts[i];
      bolt.alpha -= dt * 3.8;
      if (bolt.alpha <= 0) {
        this.lightningBolts.splice(i, 1);
        continue;
      }

      if (settings.glowStrength > 0.1) {
        ctx.strokeStyle = this.hexToRgba(palette.secondaryColor, bolt.alpha * 0.35);
        ctx.lineWidth = 8;
        ctx.beginPath();
        bolt.points.forEach((pt, idx) => {
          if (idx === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        });
        ctx.stroke();
      }

      ctx.strokeStyle = this.hexToRgba(palette.accentColor, bolt.alpha);
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      bolt.points.forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });
      ctx.stroke();
    }
    ctx.restore();
  }

  private spawnParticle(
    width: number,
    height: number,
    cx: number,
    cy: number,
    preset: MoodPreset
  ): Particle {
    const behavior = preset.particleBehavior;
    const colorIndex: 0 | 1 | 2 = Math.random() > 0.65 ? 2 : Math.random() > 0.35 ? 0 : 1;

    if (behavior === 'embers') {
      return {
        x: Math.random() * width,
        y: height + Math.random() * 40,
        vx: (Math.random() - 0.5) * 45,
        vy: -(80 + Math.random() * 190),
        size: 10 + Math.random() * 16,
        alpha: 0.7 + Math.random() * 0.3,
        life: 0,
        maxLife: 2.5 + Math.random() * 3.0,
        colorIndex,
        angle: Math.random() * Math.PI * 2,
        radius: 0,
      };
    } else if (behavior === 'ash') {
      return {
        x: Math.random() * width,
        y: -20 - Math.random() * 40,
        vx: -60 + (Math.random() - 0.5) * 140,
        vy: 55 + Math.random() * 130,
        size: 9 + Math.random() * 15,
        alpha: 0.55 + Math.random() * 0.4,
        life: 0,
        maxLife: 3.0 + Math.random() * 3.0,
        colorIndex,
        angle: Math.random() * Math.PI * 2,
        radius: 0,
      };
    } else if (behavior === 'orbit') {
      const angle = Math.random() * Math.PI * 2;
      const radius = 20 + Math.random() * 60;
      return {
        x: cx + Math.cos(angle) * radius,
        y: cy + Math.sin(angle) * radius,
        vx: 0,
        vy: 0,
        size: 10 + Math.random() * 14,
        alpha: 0.85,
        life: 0,
        maxLife: 2.8 + Math.random() * 2.2,
        colorIndex,
        angle,
        radius,
      };
    } else {
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 22,
        vy: -14 - Math.random() * 28,
        size: 9 + Math.random() * 14,
        alpha: 0.45 + Math.random() * 0.45,
        life: 0,
        maxLife: 4.0 + Math.random() * 4.0,
        colorIndex,
        angle: Math.random() * Math.PI * 2,
        radius: 0,
      };
    }
  }

  private updateAndDrawParticles(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    cx: number,
    cy: number,
    dt: number,
    preset: MoodPreset,
    _palette: ResolvedPalette,
    settings: StudioSettings,
    bassForce: number
  ): void {
    const targetCount = Math.floor((MAX_PARTICLES * settings.particleDensity) / 2);
    while (this.particles.length < targetCount) {
      const p = this.spawnParticle(width, height, cx, cy, preset);
      p.life = Math.random() * p.maxLife * 0.6;
      if (preset.particleBehavior === 'embers') {
        p.y = Math.random() * height;
      }
      this.particles.push(p);
    }
    if (this.particles.length > targetCount) {
      this.particles.length = targetCount;
    }

    const speedBoost = 1 + bassForce * 1.4;
    const sizeScale = (0.75 + settings.glowStrength * 0.35) * (1 + bassForce * 0.28);

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      p.life += dt;

      if (p.life >= p.maxLife || p.x < -60 || p.x > width + 60 || p.y < -60 || p.y > height + 60) {
        this.particles[i] = this.spawnParticle(width, height, cx, cy, preset);
        continue;
      }

      if (preset.particleBehavior === 'orbit') {
        p.angle += dt * (0.9 + this.smoothMid * 1.5);
        p.radius += dt * (95 + bassForce * 165);
        p.x = cx + Math.cos(p.angle) * p.radius;
        p.y = cy + Math.sin(p.angle) * p.radius;
      } else {
        p.angle += dt * 2.4;
        const turbulence = Math.sin(p.angle) * 28 * dt;
        p.x += p.vx * dt * speedBoost + turbulence;
        p.y += p.vy * dt * speedBoost;
      }

      const lifeRatio = p.life / p.maxLife;
      const fade = lifeRatio < 0.15 ? lifeRatio / 0.15 : 1 - (lifeRatio - 0.15) / 0.85;
      const alpha = Math.max(0, Math.min(1, p.alpha * fade * (0.65 + bassForce * 0.35)));
      const sprite = this.glowSprites[p.colorIndex];
      if (sprite && alpha > 0.02) {
        const drawSize = p.size * sizeScale;
        ctx.globalAlpha = alpha;
        ctx.drawImage(sprite, p.x - drawSize * 0.5, p.y - drawSize * 0.5, drawSize, drawSize);
      }
    }

    ctx.restore();
  }

  private updateAndDrawShockwaves(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    dt: number,
    settings: StudioSettings
  ): void {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.radius += dt * (520 + this.smoothBass * 400);
      sw.alpha = Math.max(0, 1 - sw.radius / sw.maxRadius);

      if (sw.alpha <= 0.01) {
        this.shockwaves.splice(i, 1);
        continue;
      }

      if (settings.glowStrength > 0.1) {
        ctx.strokeStyle = this.hexToRgba(sw.color, sw.alpha * 0.28);
        ctx.lineWidth = sw.lineWidth * sw.alpha * 3.2;
        ctx.beginPath();
        ctx.arc(cx, cy, sw.radius, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.strokeStyle = this.hexToRgba(sw.color, sw.alpha * 0.78);
      ctx.lineWidth = sw.lineWidth * sw.alpha;
      ctx.beginPath();
      ctx.arc(cx, cy, sw.radius, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawVisualizer(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    cx: number,
    cy: number,
    minDim: number,
    timeData: Uint8Array,
    palette: ResolvedPalette,
    settings: StudioSettings,
    bassForce: number
  ): void {
    const style = settings.visualizerStyle;

    if (style === 'circular' || style === 'both') {
      this.drawCircularSpectrum(ctx, cx, cy, minDim, palette, settings, bassForce);
    }
    if (style === 'bars' || style === 'both') {
      this.drawBottomBars(ctx, width, height, palette, settings);
    }
    if (style === 'mirror') {
      this.drawMirrorWave(ctx, width, height, timeData, palette, settings, bassForce);
    }
  }

  private drawCircularSpectrum(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    minDim: number,
    palette: ResolvedPalette,
    settings: StudioSettings,
    bassForce: number
  ): void {
    const barCount = 96;
    const baseRadius = minDim * (0.205 + bassForce * 0.03);
    const maxBarLen = minDim * 0.14;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    const lineW = Math.max(2.2, minDim * 0.0042);

    const buckets: Array<{ color: string; lines: number[] }> = [
      { color: palette.secondaryColor, lines: [] },
      { color: palette.primaryColor, lines: [] },
      { color: palette.accentColor, lines: [] },
    ];

    for (let i = 0; i < barCount; i++) {
      const halfIdx = i < barCount / 2 ? i : barCount - 1 - i;
      const binIdx = Math.min(SMOOTH_BINS - 1, Math.floor((halfIdx / (barCount / 2)) * 165) + 2);
      const val = this.smoothBins[binIdx];
      const barLen = Math.max(4, Math.pow(val, 1.15) * maxBarLen);
      const angle = (i / barCount) * Math.PI * 2 - Math.PI / 2;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);

      const x1 = cos * baseRadius;
      const y1 = sin * baseRadius;
      const x2 = cos * (baseRadius + barLen);
      const y2 = sin * (baseRadius + barLen);

      const bucketIdx = val > 0.68 ? 2 : val > 0.34 ? 1 : 0;
      buckets[bucketIdx].lines.push(x1, y1, x2, y2);
    }

    for (const bucket of buckets) {
      if (bucket.lines.length === 0) continue;
      if (settings.glowStrength > 0.1) {
        ctx.strokeStyle = this.hexToRgba(bucket.color, 0.22 * settings.glowStrength);
        ctx.lineWidth = lineW * 2.5;
        ctx.beginPath();
        for (let i = 0; i < bucket.lines.length; i += 4) {
          ctx.moveTo(bucket.lines[i], bucket.lines[i + 1]);
          ctx.lineTo(bucket.lines[i + 2], bucket.lines[i + 3]);
        }
        ctx.stroke();
      }
      ctx.strokeStyle = bucket.color;
      ctx.lineWidth = lineW;
      ctx.beginPath();
      for (let i = 0; i < bucket.lines.length; i += 4) {
        ctx.moveTo(bucket.lines[i], bucket.lines[i + 1]);
        ctx.lineTo(bucket.lines[i + 2], bucket.lines[i + 3]);
      }
      ctx.stroke();
    }

    ctx.strokeStyle = this.hexToRgba(palette.accentColor, 0.5 + bassForce * 0.3);
    ctx.lineWidth = Math.max(1.5, minDim * 0.0022);
    ctx.beginPath();
    ctx.arc(0, 0, baseRadius - 4, 0, Math.PI * 2);
    ctx.stroke();

    ctx.restore();
  }

  private drawBottomBars(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    palette: ResolvedPalette,
    settings: StudioSettings
  ): void {
    const barCount = width > height ? 76 : 44;
    const horizontalMargin = width * 0.06;
    const usableWidth = width - horizontalMargin * 2;
    const step = usableWidth / barCount;
    const barWidth = Math.max(3, step * 0.58);
    const maxBarHeight = height * 0.145;
    const baseY = height - height * 0.032;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    const barGradKey = `${height}|${palette.primaryColor}|${palette.secondaryColor}|${palette.accentColor}`;
    if (barGradKey !== this.barsGradKey || !this.barsGradCache) {
      this.barsGradKey = barGradKey;
      const grad = ctx.createLinearGradient(0, baseY, 0, baseY - maxBarHeight);
      grad.addColorStop(0, this.hexToRgba(palette.secondaryColor, 0.72));
      grad.addColorStop(0.6, palette.primaryColor);
      grad.addColorStop(1, palette.accentColor);
      this.barsGradCache = grad;
    }
    const grad = this.barsGradCache;

    if (settings.glowStrength > 0.15) {
      ctx.fillStyle = this.hexToRgba(palette.primaryColor, 0.16 * settings.glowStrength);
      for (let i = 0; i < barCount; i++) {
        const binIdx = Math.min(SMOOTH_BINS - 1, Math.floor((i / barCount) * 185) + 2);
        const val = this.smoothBins[binIdx];
        const barH = Math.max(3, Math.pow(val, 1.12) * maxBarHeight);
        const x = horizontalMargin + i * step + (step - barWidth) * 0.5;
        ctx.fillRect(x - 2, baseY - barH - 3, barWidth + 4, barH + 3);
      }
    }

    ctx.fillStyle = grad;
    for (let i = 0; i < barCount; i++) {
      const binIdx = Math.min(SMOOTH_BINS - 1, Math.floor((i / barCount) * 185) + 2);
      const val = this.smoothBins[binIdx];
      const barH = Math.max(3, Math.pow(val, 1.12) * maxBarHeight);
      const x = horizontalMargin + i * step + (step - barWidth) * 0.5;
      ctx.fillRect(x, baseY - barH, barWidth, barH);
    }

    ctx.restore();
  }

  private drawMirrorWave(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    timeData: Uint8Array,
    palette: ResolvedPalette,
    settings: StudioSettings,
    bassForce: number
  ): void {
    const waveY = height * 0.58;
    const amp = height * (0.09 + bassForce * 0.045);
    const marginX = width * 0.07;
    const span = width - marginX * 2;
    const samples = 112;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    const step = span / samples;
    const barW = Math.max(2, step * 0.52);

    ctx.fillStyle = this.hexToRgba(palette.primaryColor, 0.68);
    for (let i = 0; i < samples; i++) {
      const mirrorIdx = Math.abs(i - samples / 2) / (samples / 2);
      const binIdx = Math.min(SMOOTH_BINS - 1, Math.floor(mirrorIdx * 155) + 2);
      const val = this.smoothBins[binIdx];
      const h = Math.max(2, val * amp * 1.1);
      const x = marginX + i * step;
      ctx.fillRect(x, waveY - h, barW, h * 2);
    }

    const ribbonWidth = Math.max(2, Math.min(width, height) * 0.0026);
    if (settings.glowStrength > 0.1) {
      ctx.strokeStyle = this.hexToRgba(palette.secondaryColor, 0.3 * settings.glowStrength);
      ctx.lineWidth = ribbonWidth * 3;
      ctx.beginPath();
      const slice = Math.floor(timeData.length / samples);
      for (let i = 0; i < samples; i++) {
        const sample = (timeData[i * slice] - 128) / 128;
        const x = marginX + (i / (samples - 1)) * span;
        const y = waveY + sample * amp * 1.3;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    ctx.strokeStyle = palette.accentColor;
    ctx.lineWidth = ribbonWidth;
    ctx.beginPath();
    const slice = Math.floor(timeData.length / samples);
    for (let i = 0; i < samples; i++) {
      const sample = (timeData[i * slice] - 128) / 128;
      const x = marginX + (i / (samples - 1)) * span;
      const y = waveY + sample * amp * 1.3;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.restore();
  }

  private drawTypographyOverlay(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    minDim: number,
    timeSec: number,
    palette: ResolvedPalette,
    settings: StudioSettings,
    bassForce: number
  ): void {
    const title = (settings.trackTitle || '').trim();
    const subtitle = (settings.channelSubtitle || '').trim();
    const mantra = (settings.mantraCaption || '').trim();
    if (!title && !subtitle && !mantra) return;

    const isPortrait = height > width;
    const anchorY = isPortrait ? height * 0.715 : height * 0.725;
    const fontLoadedFlag =
      typeof document !== 'undefined' && document.fonts?.check('700 24px "Cinzel"') ? '1' : '0';
    const glowQ = Math.round(settings.glowStrength * 10);

    // 1. Cached Scrim + Track Title + Channel Subtitle (avoids per-frame shadowBlur)
    const titleKey = `${width}x${height}|${title}|${subtitle}|${palette.primaryColor}|${palette.secondaryColor}|${palette.accentColor}|${glowQ}|${fontLoadedFlag}`;
    if (titleKey !== this.titleCacheKey || !this.titleCacheCanvas) {
      this.titleCacheKey = titleKey;
      const topY = Math.max(0, Math.floor(anchorY - minDim * 0.16));
      const boxH = Math.min(height - topY, Math.ceil(minDim * 0.36));
      this.titleCacheTop = topY;

      const tc = this.titleCacheCanvas || document.createElement('canvas');
      tc.width = width;
      tc.height = boxH;
      const tCtx = tc.getContext('2d');
      if (tCtx) {
        tCtx.clearRect(0, 0, width, boxH);
        const localAnchorY = anchorY - topY;
        tCtx.textAlign = 'center';
        tCtx.textBaseline = 'middle';

        const scrimGrad = tCtx.createRadialGradient(
          width * 0.5,
          localAnchorY + minDim * 0.02,
          minDim * 0.04,
          width * 0.5,
          localAnchorY + minDim * 0.02,
          width * 0.45
        );
        scrimGrad.addColorStop(0, 'rgba(4, 6, 12, 0.62)');
        scrimGrad.addColorStop(1, 'rgba(4, 6, 12, 0)');
        tCtx.fillStyle = scrimGrad;
        tCtx.fillRect(0, 0, width, boxH);

        if (title) {
          const titleSize = Math.round(minDim * (isPortrait ? 0.048 : 0.044));
          tCtx.font = `700 ${titleSize}px "Cinzel", Georgia, serif`;
          tCtx.shadowColor = palette.primaryColor;
          tCtx.shadowBlur = 14 * settings.glowStrength;
          tCtx.fillStyle = '#F8FAFC';
          tCtx.fillText(title, width * 0.5, localAnchorY, width * 0.86);
        }

        if (subtitle) {
          const subSize = Math.round(minDim * (isPortrait ? 0.02 : 0.0185));
          const subY = localAnchorY + minDim * (isPortrait ? 0.052 : 0.048);
          tCtx.font = `600 ${subSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
          tCtx.shadowColor = palette.secondaryColor;
          tCtx.shadowBlur = 6 * settings.glowStrength;
          tCtx.fillStyle = palette.accentColor;

          const tracked = subtitle.toUpperCase().split('').join('\u200A');
          tCtx.fillText(tracked, width * 0.5, subY, width * 0.8);
        }
      }
      this.titleCacheCanvas = tc;
    }

    ctx.drawImage(this.titleCacheCanvas, 0, this.titleCacheTop);

    // 2. Cached Sacred Mantra plate drawn with gentle pulsing alpha
    if (mantra) {
      const mantraY = anchorY + minDim * (isPortrait ? 0.095 : 0.092);
      const mantraKey = `${width}x${height}|${mantra}|${palette.primaryColor}|${glowQ}|${fontLoadedFlag}`;
      if (mantraKey !== this.mantraCacheKey || !this.mantraCacheCanvas) {
        this.mantraCacheKey = mantraKey;
        const boxH = Math.ceil(minDim * 0.09);
        const topY = Math.max(0, Math.floor(mantraY - boxH * 0.5));
        this.mantraCacheTop = topY;

        const mc = this.mantraCacheCanvas || document.createElement('canvas');
        mc.width = width;
        mc.height = boxH;
        const mCtx = mc.getContext('2d');
        if (mCtx) {
          mCtx.clearRect(0, 0, width, boxH);
          const mantraSize = Math.round(minDim * (isPortrait ? 0.022 : 0.02));
          mCtx.textAlign = 'center';
          mCtx.textBaseline = 'middle';
          mCtx.font = `500 ${mantraSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
          mCtx.shadowColor = palette.primaryColor;
          mCtx.shadowBlur = 8 * settings.glowStrength;
          mCtx.fillStyle = '#E2E8F0';
          mCtx.fillText(mantra, width * 0.5, mantraY - topY, width * 0.82);
        }
        this.mantraCacheCanvas = mc;
      }

      const mantraAlpha = Math.min(
        1,
        0.65 + 0.35 * (0.5 + 0.5 * Math.sin(timeSec * 2.1)) * (0.7 + bassForce * 0.4)
      );
      ctx.save();
      ctx.globalAlpha = mantraAlpha;
      ctx.drawImage(this.mantraCacheCanvas, 0, this.mantraCacheTop);
      ctx.restore();
    }
  }

  private hexToRgba(hex: string, alpha: number): string {
    const clean = hex.replace('#', '');
    const r = parseInt(clean.substring(0, 2), 16) || 0;
    const g = parseInt(clean.substring(2, 4), 16) || 0;
    const b = parseInt(clean.substring(4, 6), 16) || 0;
    return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, alpha))})`;
  }
}
