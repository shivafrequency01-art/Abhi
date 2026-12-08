import { MOOD_PRESETS } from '../presets/moodPresets';
import {
  AudioMetrics,
  DivineEmblemType,
  DivineParticleMode,
  GenreVisualizerMode,
  GeometryMotif,
  LoadedVaultArtwork,
  MandalaFrameType,
  MoodPreset,
  ShivaArtworkItem,
  ShivaArtworkStudioEngine,
  ShivaAssetPackEngine,
  ShivaAssetSelection,
  StudioSettings,
} from '../types/studio';
import { renderDivineScene } from '../utils/divineScenes';
import { SHIVA_1200_ENGINE } from '../utils/shiva1200Engine';
import {
  drawVectorSacredCrest,
  drawVectorTrishulIcon,
  stripCanvasUnsafeEmojis,
} from '../utils/canvasVectorSymbols';
import {
  ChapterEvolutionState,
  COSMIC_BACKDROP_GRADIENTS,
  getChapterEvolution,
} from '../utils/visualDnaEngine';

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
  private isManualEmblem = false;
  private vaultArtwork: LoadedVaultArtwork | null = null;
  private assetPack: ShivaAssetPackEngine | null = null;
  private assetPackSelection: ShivaAssetSelection | null = null;
  private artworkStudio: ShivaArtworkStudioEngine | null = null;
  private activeArtwork: ShivaArtworkItem | null = null;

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

  public setEmblemImage(img: HTMLImageElement | null, isManual = false): void {
    this.emblemImage = img;
    this.isManualEmblem = Boolean(img && isManual);
  }

  public setAssetPack(
    pack: ShivaAssetPackEngine | null,
    selection: ShivaAssetSelection | null
  ): void {
    this.assetPack = pack;
    this.assetPackSelection = selection;
  }

  public setArtworkStudio(
    studio: ShivaArtworkStudioEngine | null,
    artwork: ShivaArtworkItem | null
  ): void {
    this.artworkStudio = studio;
    this.activeArtwork = artwork;
  }

  public setVaultArtwork(artwork: LoadedVaultArtwork | null): void {
    this.vaultArtwork = artwork;
  }

  private resolvePalette(preset: MoodPreset, settings: StudioSettings): ResolvedPalette {
    const hasVault = Boolean(
      this.vaultArtwork?.image &&
        this.vaultArtwork.image.complete &&
        this.vaultArtwork.image.naturalWidth > 0
    );
    if (!hasVault && this.artworkStudio && this.activeArtwork) {
      return {
        primaryColor: this.activeArtwork.palette.primary,
        secondaryColor: this.activeArtwork.palette.secondary,
        accentColor: this.activeArtwork.palette.accent,
        bgGradientTop: this.activeArtwork.palette.bgInner,
        bgGradientBottom: this.activeArtwork.palette.bgOuter,
      };
    }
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

    // 4-Chapter In-Song Evolution (Intro -> Build-Up -> Bass Drop / Climax -> Outro)
    const dna = settings.visualDna ?? null;
    const primarySceneId =
      settings.sceneMode === 'auto' ? settings.resolvedSceneId : settings.sceneMode;
    const chapter = getChapterEvolution(
      trackProgress01,
      rawMetrics.bass,
      dna,
      primarySceneId,
      settings.autoEvolveScenes
    );

    // Beat / transient detection (using deterministic playback timeSec for live + offline parity)
    if (timeSec < this.lastBeatTime - 0.5) {
      this.lastBeatTime = timeSec;
      this.lastLightningTime = timeSec;
    }
    const bassSpike = rawMetrics.bass - this.prevBass;
    this.prevBass = rawMetrics.bass;

    const allowShockwaves =
      settings.enableChromaticDrop || settings.enableMandalaOverlay === true;
    if (
      (rawMetrics.bass > preset.beatThreshold || bassSpike > 0.14) &&
      timeSec - this.lastBeatTime > 0.2 &&
      rawMetrics.bass > 0.28
    ) {
      this.lastBeatTime = timeSec;
      if (settings.enableCameraShake === true) {
        this.shakeEnergy = Math.min(1.45, (rawMetrics.bass - preset.beatThreshold * 0.65) * 1.45);
      }
      if (settings.enableChromaticDrop) {
        this.chromaticEnergy = 1.0;
      }
      if (allowShockwaves) {
        this.shockwaves.push({
          radius: minDim * 0.14,
          maxRadius: Math.max(width, height) * 0.65,
          alpha: 0.88,
          lineWidth: 2.5 + bassForce * 2.8,
          color: this.shockwaves.length % 2 === 0 ? palette.primaryColor : palette.accentColor,
        });
      }
    }

    const activeParticleMode: DivineParticleMode =
      dna?.particleMode ??
      (preset.particleBehavior === 'ash'
        ? 'vajra-lightning'
        : preset.particleBehavior === 'stardust'
          ? 'cosmic-stardust'
          : preset.particleBehavior === 'orbit'
            ? 'golden-diyas'
            : 'rudra-embers');

    const allowParticles = settings.enableExtraParticles === true;
    const allowLightning =
      allowParticles && (preset.lightningEnabled || activeParticleMode === 'vajra-lightning');
    if (
      allowLightning &&
      (rawMetrics.treble > 0.54 || rawMetrics.bass > 0.62 || bassSpike > 0.16) &&
      timeSec - this.lastLightningTime > 0.34
    ) {
      this.lastLightningTime = timeSec;
      this.spawnLightning(width, height);
    }

    // Smooth damped harmonic recoil & chromatic decay (camera shake OFF by default unless user toggles it)
    this.shakeEnergy *= Math.exp(-clampedDt * 12);
    this.chromaticEnergy *= Math.exp(-clampedDt * 9);
    if (settings.enableCameraShake === true) {
      const genreShakeScale = Math.max(0.5, preset.cameraShakeAmount || 0.75);
      const shakePx = this.shakeEnergy * 14 * genreShakeScale * settings.bassPulseIntensity;
      this.shakeX = Math.sin(timeSec * 36) * shakePx;
      this.shakeY = Math.cos(timeSec * 29) * shakePx * 0.75;
    } else {
      this.shakeEnergy = 0;
      this.shakeX = 0;
      this.shakeY = 0;
    }

    ctx.save();
    ctx.clearRect(0, 0, width, height);

    const readyCustomImages = this.customBgImages.filter(
      (img) => img && img.complete && img.naturalWidth > 0
    );
    const hasCustomBackgrounds = readyCustomImages.length > 0;
    const hasVaultArtwork = Boolean(
      this.vaultArtwork &&
        this.vaultArtwork.image &&
        this.vaultArtwork.image.complete &&
        this.vaultArtwork.image.naturalWidth > 0
    );
    const isVaultScreenMode = Boolean(
      hasVaultArtwork && this.vaultArtwork?.meta.blendMode === 'screen'
    );
    const isUploadedOriginalMode =
      (hasVaultArtwork && !isVaultScreenMode) || (!hasVaultArtwork && hasCustomBackgrounds);
    const hasArtworkStudio =
      !hasVaultArtwork && !hasCustomBackgrounds && Boolean(this.artworkStudio && this.activeArtwork);
    const hasAssetPack =
      !hasVaultArtwork &&
      !hasCustomBackgrounds &&
      !hasArtworkStudio &&
      Boolean(this.assetPack && this.assetPackSelection);

    if (hasVaultArtwork && this.vaultArtwork) {
      if (isVaultScreenMode) {
        this.drawVaultCosmicBackdrop(
          ctx,
          width,
          height,
          cx,
          cy,
          minDim,
          bassForce,
          palette,
          chapter
        );
      } else {
        ctx.fillStyle = '#000000';
        ctx.fillRect(0, 0, width, height);
      }
    } else if (hasCustomBackgrounds) {
      // Uploaded custom images render directly onto pure #000000 with 100% original colors
      const tempoMult = settings.visualDna?.energySignature.tempoMultiplier ?? 1;
      const slotSec = Math.max(7.0, 11.0 / tempoMult);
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

      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, width, height);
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
    } else if (hasArtworkStudio && this.artworkStudio && this.activeArtwork) {
      this.artworkStudio.renderArtworkToCanvas(
        ctx,
        width,
        height,
        this.activeArtwork,
        {
          bass: Math.min(1, this.smoothBass * chapter.glowBoost),
          mid: Math.min(1, this.smoothMid * (0.9 + chapter.secondaryAccentAlpha * 0.25)),
          treble: this.smoothTreble,
        },
        timeSec
      );
    } else if (hasAssetPack && this.assetPack && this.assetPackSelection) {
      // Layer 1 & 3 from loaded SHIVA_ASSET_PACK, modulated by 4-Chapter progression
      this.assetPack.renderCompositeFrame(
        ctx,
        width,
        height,
        this.assetPackSelection,
        {
          bass: Math.min(1, this.smoothBass * chapter.glowBoost),
          mid: Math.min(1, this.smoothMid * (0.9 + chapter.secondaryAccentAlpha * 0.25)),
          treble: this.smoothTreble,
        },
        timeSec
      );

      // Subtle Chapter Atmosphere Glow Evolution across chapters
      if (chapter.chapterIndex >= 1) {
        const chapterSpec = COSMIC_BACKDROP_GRADIENTS[chapter.backdropShiftIndex];
        const aura = ctx.createRadialGradient(cx, cy, minDim * 0.06, cx, cy, minDim * 0.68);
        aura.addColorStop(0, this.hexToRgba(chapterSpec.halo, 0.08 * chapter.secondaryAccentAlpha));
        aura.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = aura;
        ctx.fillRect(0, 0, width, height);
        ctx.restore();
      }
    } else {
      // Layer 1: Dynamic Backdrop + Built-in Divine Scene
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
        chapter
      );
    }

    // Cosmic Warp Tunnel (Z-Depth Starfield — sits behind dark-bg Shiva vault artworks!)
    if (settings.enableWarpTunnel) {
      this.updateAndDrawWarpTunnel(ctx, width, height, cx, cy, clampedDt, palette, bassForce);
    }

    // Apply smooth camera recoil to reactive foreground layers
    ctx.save();
    ctx.translate(this.shakeX, this.shakeY);

    const speedFactor =
      chapter.rotationSpeedMultiplier * (dna?.energySignature.tempoMultiplier ?? 1);
    this.mandalaAngle += clampedDt * preset.mandalaSpeed * speedFactor * (1 + this.smoothMid * 1.35);

    if (hasVaultArtwork && this.vaultArtwork) {
      if (isVaultScreenMode && settings.enableGodRays) {
        this.godRayAngle +=
          clampedDt * (0.14 + this.smoothMid * 0.35) * chapter.rotationSpeedMultiplier;
        this.drawVolumetricGodRays(
          ctx,
          cx,
          cy,
          minDim,
          palette,
          settings,
          bassForce * chapter.glowBoost
        );
      }

      this.drawVaultArtworkComposite(
        ctx,
        this.vaultArtwork,
        width,
        height,
        cx,
        cy,
        minDim,
        timeSec,
        palette,
        settings,
        bassForce,
        chapter
      );

      if (allowParticles) {
        if (this.lightningBolts.length > 0) {
          this.updateAndDrawLightning(ctx, clampedDt, palette, settings);
        }
        this.updateAndDrawParticles(
          ctx,
          width,
          height,
          cx,
          cy,
          clampedDt,
          activeParticleMode,
          palette,
          settings,
          bassForce,
          chapter
        );
      }
    } else if (hasCustomBackgrounds) {
      // Keep uploaded image 100% crisp without heavy tint/vignette/procedural figure over it
      if (settings.enableMandalaOverlay === true) {
        this.drawMandalaAccentRing(ctx, cx, cy, minDim, palette, bassForce, chapter);
      }
      if (allowParticles) {
        if (this.lightningBolts.length > 0) {
          this.updateAndDrawLightning(ctx, clampedDt, palette, settings);
        }
        this.updateAndDrawParticles(
          ctx,
          width,
          height,
          cx,
          cy,
          clampedDt,
          activeParticleMode,
          palette,
          settings,
          bassForce,
          chapter
        );
      }
    } else if (!hasAssetPack && !hasArtworkStudio) {
      // Volumetric God Rays behind Sacred Frame (only when explicitly enabled)
      if (settings.enableGodRays) {
        this.godRayAngle += clampedDt * (0.14 + this.smoothMid * 0.35) * chapter.rotationSpeedMultiplier;
        this.drawVolumetricGodRays(ctx, cx, cy, minDim, palette, settings, bassForce * chapter.glowBoost);
      }

      // Optional Sacred Geometry Mandala Frame (OFF by default to prevent visual clutter)
      if (settings.enableMandalaOverlay === true) {
        const mandalaFrame: MandalaFrameType =
          dna?.mandalaFrame ?? this.mapMotifToMandalaFrame(settings.geometryMotif);
        this.drawSacredGeometryFrame(
          ctx,
          cx,
          cy,
          minDim,
          timeSec,
          palette,
          settings,
          bassForce,
          mandalaFrame,
          chapter
        );
      }

      // Layer 2: Central Divine Emblem (Manual uploaded logo OR Built-in Meditating Shiva / Trishul Silhouette)
      if (
        this.isManualEmblem &&
        this.emblemImage &&
        this.emblemImage.complete &&
        this.emblemImage.naturalWidth > 0
      ) {
        this.drawCenterEmblem(ctx, cx, cy, minDim, bassForce, palette);
      } else {
        const fallbackEmblem: DivineEmblemType = dna?.emblemType || 'trishul-damru';
        this.drawCentralDivineEmblem(
          ctx,
          cx,
          cy,
          minDim,
          timeSec,
          palette,
          bassForce,
          fallbackEmblem,
          chapter
        );
      }

      if (allowParticles) {
        if (this.lightningBolts.length > 0) {
          this.updateAndDrawLightning(ctx, clampedDt, palette, settings);
        }
        this.updateAndDrawParticles(
          ctx,
          width,
          height,
          cx,
          cy,
          clampedDt,
          activeParticleMode,
          palette,
          settings,
          bassForce,
          chapter
        );
      }
    } else {
      // Minimalist mode: only draw extra mandala accent ring or particles if user explicitly enabled them
      if (settings.enableGodRays) {
        this.godRayAngle += clampedDt * (0.14 + this.smoothMid * 0.35) * chapter.rotationSpeedMultiplier;
        this.drawVolumetricGodRays(ctx, cx, cy, minDim, palette, settings, bassForce * chapter.glowBoost);
      }
      if (settings.enableMandalaOverlay === true) {
        this.drawMandalaAccentRing(ctx, cx, cy, minDim, palette, bassForce, chapter);
      }
      if (allowParticles) {
        if (this.lightningBolts.length > 0) {
          this.updateAndDrawLightning(ctx, clampedDt, palette, settings);
        }
        this.updateAndDrawParticles(
          ctx,
          width,
          height,
          cx,
          cy,
          clampedDt,
          activeParticleMode,
          palette,
          settings,
          bassForce,
          chapter
        );
      }
    }

    // Expanding Circular Shockwave Rings + Chromatic Drop Pulse (only when enabled)
    if (allowShockwaves && this.shockwaves.length > 0) {
      this.updateAndDrawShockwaves(ctx, cx, cy, clampedDt, settings);
    } else if (!allowShockwaves) {
      this.shockwaves.length = 0;
    }

    if (settings.enableChromaticDrop && this.chromaticEnergy > 0.04) {
      this.drawChromaticDropRing(ctx, cx, cy, minDim, palette, bassForce);
    }

    // Layer 3: Single Clean Beat-Reactive Ring or Minimal Spectrum Bar
    this.drawVisualizer(
      ctx,
      width,
      height,
      cx,
      hasArtworkStudio ? height * 0.41 : cy,
      minDim,
      timeSec,
      timeData,
      palette,
      settings,
      bassForce,
      null,
      chapter,
      hasArtworkStudio || hasVaultArtwork || hasCustomBackgrounds ? 1.55 : 1
    );

    ctx.restore(); // End recoil transform

    // Cinematic Reactive Frame Border
    if (settings.enableReactiveFrame) {
      this.drawReactiveFrame(ctx, width, height, minDim, palette, bassForce, settings);
    }

    // Crisp Typography + Mantra Overlay
    if (settings.showOverlay) {
      this.drawTypographyOverlay(
        ctx,
        width,
        height,
        minDim,
        timeSec,
        palette,
        settings,
        bassForce,
        isUploadedOriginalMode
      );
    }

    ctx.restore();
  }

  private drawVaultCosmicBackdrop(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    cx: number,
    cy: number,
    minDim: number,
    bassForce: number,
    palette: ResolvedPalette,
    chapter: ChapterEvolutionState
  ): void {
    const spec =
      COSMIC_BACKDROP_GRADIENTS[chapter.backdropShiftIndex] || COSMIC_BACKDROP_GRADIENTS[0];
    const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
    bgGrad.addColorStop(0, spec.top);
    bgGrad.addColorStop(0.55, spec.mid);
    bgGrad.addColorStop(1, spec.bottom);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    const haloGrad = ctx.createRadialGradient(
      cx,
      cy,
      minDim * 0.04,
      cx,
      cy,
      Math.max(width, height) * 0.7
    );
    haloGrad.addColorStop(
      0,
      this.hexToRgba(spec.halo, Math.min(0.75, 0.28 + bassForce * 0.2 * chapter.glowBoost))
    );
    haloGrad.addColorStop(0.45, this.hexToRgba(palette.primaryColor, 0.14));
    haloGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = haloGrad;
    ctx.fillRect(0, 0, width, height);
  }

  private drawVaultArtworkComposite(
    ctx: CanvasRenderingContext2D,
    artwork: LoadedVaultArtwork,
    width: number,
    height: number,
    cx: number,
    cy: number,
    minDim: number,
    timeSec: number,
    palette: ResolvedPalette,
    settings: StudioSettings,
    bassForce: number,
    chapter: ChapterEvolutionState
  ): void {
    const img = artwork.image;
    const iw = img.naturalWidth || img.width;
    const ih = img.naturalHeight || img.height;
    if (!iw || !ih) return;

    const useBlackBgScreen = artwork.meta.blendMode === 'screen';

    if (!useBlackBgScreen) {
      // 100% Original Colors mode: pure source-over, alpha 1.0, filter none on #000000 with subtle beat zoom
      const bassZoom = 1 + Math.min(0.06, bassForce * 0.04);
      const baseScale = Math.max(width / iw, height / ih);
      const drawW = iw * baseScale * bassZoom;
      const drawH = ih * baseScale * bassZoom;
      const drawX = (width - drawW) * 0.5;
      const drawY = (height - drawH) * 0.45;

      ctx.save();
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1.0;
      ctx.filter = 'none';
      ctx.drawImage(img, drawX, drawY, drawW, drawH);
      ctx.restore();
      return;
    }

    // Optional Black-BG Screen mode (manual toggle for pure vector logos on black)
    const bassPulse = 1 + Math.min(0.08, bassForce * 0.055);
    const kenBurnsZoom = 1.04 + Math.sin(timeSec * 0.34) * 0.032;
    const baseScale = Math.max(width / iw, height / ih);
    const drawW = iw * baseScale * kenBurnsZoom * bassPulse;
    const drawH = ih * baseScale * kenBurnsZoom * bassPulse;

    const maxPanX = Math.max(0, (drawW - width) * 0.38);
    const maxPanY = Math.max(0, (drawH - height) * 0.38);
    const drawX = (width - drawW) * 0.5 + Math.cos(timeSec * 0.24) * maxPanX;
    const drawY = (height - drawH) * 0.44 + Math.sin(timeSec * 0.19) * maxPanY;

    const auraR = minDim * (0.28 + Math.min(0.08, bassForce * 0.055)) * bassPulse;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const auraRingGrad = ctx.createRadialGradient(cx, cy, auraR * 0.45, cx, cy, auraR * 1.32);
    auraRingGrad.addColorStop(0, 'rgba(0,0,0,0)');
    auraRingGrad.addColorStop(
      0.62,
      this.hexToRgba(palette.primaryColor, Math.min(0.42, (0.16 + bassForce * 0.16) * chapter.glowBoost))
    );
    auraRingGrad.addColorStop(
      0.84,
      this.hexToRgba(palette.secondaryColor, Math.min(0.32, (0.12 + this.smoothMid * 0.14) * chapter.glowBoost))
    );
    auraRingGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = auraRingGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, auraR * 1.32, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = this.hexToRgba(
      palette.accentColor,
      Math.min(0.65, (0.22 + bassForce * 0.25) * Math.max(0.4, settings.glowStrength))
    );
    ctx.lineWidth = Math.max(2, minDim * 0.0032);
    ctx.beginPath();
    ctx.arc(cx, cy, auraR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = 0.96;
    ctx.filter = 'none';
    ctx.drawImage(img, drawX, drawY, drawW, drawH);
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
    const hasMultiple = this.customBgImages.length > 1;
    const zoom = 1 + Math.min(0.06, bassForce * 0.04) + (hasMultiple ? slotProgress * 0.04 : 0);
    const drawW = mediaW * baseScale * zoom;
    const drawH = mediaH * baseScale * zoom;

    const panDirX = imageIndex % 2 === 0 ? 1 : -1;
    const panDirY = imageIndex % 3 === 0 ? 1 : -1;
    const maxPanX = Math.max(0, (drawW - width) * 0.35);
    const maxPanY = Math.max(0, (drawH - height) * 0.35);
    const panProgress = hasMultiple ? slotProgress - 0.5 : 0;
    const drawX = (width - drawW) * 0.5 + panDirX * panProgress * maxPanX + this.shakeX * 0.4;
    const drawY = (height - drawH) * 0.45 + panDirY * panProgress * maxPanY + this.shakeY * 0.4;

    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = alpha >= 0.999 ? 1.0 : Math.max(0, Math.min(1, alpha));
    ctx.filter = 'none';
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
    chapter: ChapterEvolutionState
  ): void {
    const readyCustomImages = this.customBgImages.filter(
      (img) => img && img.complete && img.naturalWidth > 0
    );
    const hasCustomBackgrounds = readyCustomImages.length > 0;

    if (hasCustomBackgrounds) {
      const tempoMult = settings.visualDna?.energySignature.tempoMultiplier ?? 1;
      const slotSec = Math.max(7.0, 11.0 / tempoMult);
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
    } else {
      const spec =
        COSMIC_BACKDROP_GRADIENTS[chapter.backdropShiftIndex] || COSMIC_BACKDROP_GRADIENTS[0];
      const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
      bgGrad.addColorStop(0, spec.top);
      bgGrad.addColorStop(0.55, spec.mid);
      bgGrad.addColorStop(1, spec.bottom);
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, width, height);

      const haloGrad = ctx.createRadialGradient(
        cx,
        cy,
        minDim * 0.05,
        cx,
        cy,
        Math.max(width, height) * 0.68
      );
      haloGrad.addColorStop(0, this.hexToRgba(spec.halo, 0.24 + bassForce * 0.14 * chapter.glowBoost));
      haloGrad.addColorStop(0.5, this.hexToRgba(palette.secondaryColor, 0.09));
      haloGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = haloGrad;
      ctx.fillRect(0, 0, width, height);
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
        vignette.addColorStop(1, 'rgba(3, 5, 10, 0.66)');
        oCtx.fillStyle = vignette;
        oCtx.fillRect(0, 0, width, height);
      }
      this.overlayCacheCanvas = oc;
    }

    if (hasCustomBackgrounds) {
      ctx.drawImage(this.overlayCacheCanvas, 0, 0);
    }

    renderDivineScene({
      ctx,
      width,
      height,
      cx,
      cy,
      minDim,
      timeSec,
      sceneId: chapter.sceneA,
      metrics,
      bassForce: bassForce * chapter.glowBoost,
      beatSpike,
      glowStrength: settings.glowStrength * chapter.glowBoost,
      alpha: 1 - chapter.blendB,
      transparentBackdrop: true,
    });

    if (chapter.blendB > 0.005 && chapter.sceneB !== chapter.sceneA) {
      renderDivineScene({
        ctx,
        width,
        height,
        cx,
        cy,
        minDim,
        timeSec,
        sceneId: chapter.sceneB,
        metrics,
        bassForce: bassForce * chapter.glowBoost,
        beatSpike,
        glowStrength: settings.glowStrength * chapter.glowBoost,
        alpha: chapter.blendB,
        transparentBackdrop: true,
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

  private mapMotifToMandalaFrame(motif: GeometryMotif): MandalaFrameType {
    switch (motif) {
      case 'sri-yantra':
        return 'sri-yantra';
      case 'trishul-lotus':
        return 'lotus-12';
      case 'damaru-vortex':
        return 'kalabhairava-rings';
      case 'kailash-chakra':
        return 'rudraksha-108';
      default:
        return 'shockwave-ripples';
    }
  }

  private drawMandalaAccentRing(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    minDim: number,
    palette: ResolvedPalette,
    bassForce: number,
    chapter: ChapterEvolutionState
  ): void {
    const r = minDim * (0.24 + bassForce * 0.025);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(this.mandalaAngle * 0.7);
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = this.hexToRgba(palette.accentColor, 0.14 + chapter.secondaryAccentAlpha * 0.2);
    ctx.lineWidth = Math.max(1.5, minDim * 0.002);
    ctx.setLineDash([8, 12]);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  private drawSacredGeometryFrame(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    minDim: number,
    timeSec: number,
    palette: ResolvedPalette,
    settings: StudioSettings,
    bassForce: number,
    frame: MandalaFrameType,
    chapter: ChapterEvolutionState
  ): void {
    const baseRadius = minDim * (0.2 + bassForce * 0.028);
    const glowAlpha = Math.min(0.48, 0.17 * settings.glowStrength * chapter.glowBoost);

    ctx.save();
    ctx.translate(cx, cy);
    ctx.globalCompositeOperation = 'lighter';

    const aura = ctx.createRadialGradient(0, 0, baseRadius * 0.1, 0, 0, baseRadius * 1.48);
    aura.addColorStop(0, this.hexToRgba(palette.primaryColor, 0.22 + bassForce * 0.14));
    aura.addColorStop(0.55, this.hexToRgba(palette.secondaryColor, 0.09));
    aura.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, baseRadius * 1.48, 0, Math.PI * 2);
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

    if (frame === 'sri-yantra') {
      ctx.save();
      ctx.rotate(this.mandalaAngle * 0.85);
      strokeWithGlow(palette.primaryColor, 0.54 + this.smoothMid * 0.35, () => {
        for (let t = 0; t < 4; t++) {
          const r = baseRadius * (0.52 + t * 0.12);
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
      strokeWithGlow(palette.secondaryColor, 0.48 + this.smoothTreble * 0.3, () => {
        for (let t = 0; t < 3; t++) {
          const r = baseRadius * (0.58 + t * 0.14);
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
    } else if (frame === 'lotus-12') {
      ctx.save();
      ctx.rotate(this.mandalaAngle);
      strokeWithGlow(palette.primaryColor, 0.48 + this.smoothMid * 0.35, () => {
        const petals = 12;
        for (let i = 0; i < petals; i++) {
          const a = (i / petals) * Math.PI * 2;
          const cos = Math.cos(a);
          const sin = Math.sin(a);
          const perpX = -sin;
          const perpY = cos;
          const r0 = baseRadius * 0.52;
          const r1 = baseRadius * 1.02;
          const w = baseRadius * 0.21;
          ctx.moveTo(cos * r0, sin * r0);
          ctx.quadraticCurveTo(
            cos * baseRadius * 0.8 + perpX * w,
            sin * baseRadius * 0.8 + perpY * w,
            cos * r1,
            sin * r1
          );
          ctx.quadraticCurveTo(
            cos * baseRadius * 0.8 - perpX * w,
            sin * baseRadius * 0.8 - perpY * w,
            cos * r0,
            sin * r0
          );
        }
      });
      ctx.restore();
    } else if (frame === 'rudraksha-108') {
      ctx.save();
      ctx.rotate(this.mandalaAngle * 0.45);
      const beads = 108;
      const ringR = baseRadius * (0.88 + bassForce * 0.04);
      const beadR = Math.max(2, minDim * 0.0042);
      ctx.fillStyle = this.hexToRgba(palette.primaryColor, 0.72);
      for (let i = 0; i < beads; i++) {
        const a = (i / beads) * Math.PI * 2;
        const pulse = i % 9 === 0 ? 1.55 : 1;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * ringR, Math.sin(a) * ringR, beadR * pulse, 0, Math.PI * 2);
        ctx.fill();
      }
      strokeWithGlow(palette.secondaryColor, 0.42, () => {
        ctx.arc(0, 0, baseRadius * 0.68, 0, Math.PI * 2);
        ctx.moveTo(baseRadius * 1.02, 0);
        ctx.arc(0, 0, baseRadius * 1.02, 0, Math.PI * 2);
      });
      ctx.restore();
    } else if (frame === 'kalabhairava-rings') {
      ctx.save();
      ctx.rotate(this.mandalaAngle * 0.9);
      strokeWithGlow(palette.primaryColor, 0.56 + bassForce * 0.25, () => {
        ctx.arc(0, 0, baseRadius * 0.96, 0, Math.PI * 2);
        const ticks = 24;
        for (let i = 0; i < ticks; i++) {
          const a = (i / ticks) * Math.PI * 2;
          const rIn = baseRadius * (i % 2 === 0 ? 0.84 : 0.89);
          ctx.moveTo(Math.cos(a) * rIn, Math.sin(a) * rIn);
          ctx.lineTo(Math.cos(a) * baseRadius * 0.96, Math.sin(a) * baseRadius * 0.96);
        }
      });
      ctx.restore();

      ctx.save();
      ctx.rotate(-this.mandalaAngle * 1.45);
      strokeWithGlow(palette.secondaryColor, 0.5 + this.smoothMid * 0.3, () => {
        for (let arm = 0; arm < 6; arm++) {
          const baseA = (arm / 6) * Math.PI * 2;
          ctx.moveTo(
            Math.cos(baseA) * baseRadius * (0.56 + (arm % 2) * 0.14),
            Math.sin(baseA) * baseRadius * (0.56 + (arm % 2) * 0.14)
          );
          ctx.arc(0, 0, baseRadius * (0.56 + (arm % 2) * 0.14), baseA, baseA + Math.PI * 0.42);
        }
      });
      ctx.restore();
    } else {
      // Sacred Shockwave Ripples
      strokeWithGlow(palette.primaryColor, 0.52 + bassForce * 0.25, () => {
        for (let ring = 0; ring < 4; ring++) {
          const phase = ((timeSec * 0.55 + ring * 0.25) % 1);
          const rr = baseRadius * (0.48 + phase * 0.65);
          ctx.moveTo(rr, 0);
          ctx.arc(0, 0, rr, 0, Math.PI * 2);
        }
      });
    }

    // Chapter secondary aura rim (grows stronger during Build-Up and Climax)
    if (chapter.secondaryAccentAlpha > 0.2) {
      strokeWithGlow(palette.accentColor, 0.35 + chapter.secondaryAccentAlpha * 0.45, () => {
        ctx.arc(0, 0, baseRadius * 0.44 * (1 + bassForce * 0.12), 0, Math.PI * 2);
      });
    }

    ctx.restore();
  }

  private drawCentralDivineEmblem(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    minDim: number,
    timeSec: number,
    palette: ResolvedPalette,
    bassForce: number,
    emblemType: DivineEmblemType,
    chapter: ChapterEvolutionState
  ): void {
    const s = minDim * (0.095 + bassForce * 0.018);

    ctx.save();
    ctx.translate(cx, cy);
    ctx.globalCompositeOperation = 'lighter';

    // Core glow plate
    const core = ctx.createRadialGradient(0, 0, s * 0.1, 0, 0, s * 1.45);
    core.addColorStop(0, this.hexToRgba(palette.accentColor, 0.35 + bassForce * 0.25));
    core.addColorStop(0.55, this.hexToRgba(palette.primaryColor, 0.16));
    core.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(0, 0, s * 1.45, 0, Math.PI * 2);
    ctx.fill();

    // Secondary chapter crown rays behind emblem during Build-Up / Climax
    if (chapter.secondaryAccentAlpha > 0.3) {
      ctx.save();
      ctx.rotate(timeSec * 0.35);
      ctx.strokeStyle = this.hexToRgba(palette.accentColor, chapter.secondaryAccentAlpha * 0.42);
      ctx.lineWidth = Math.max(1.5, s * 0.03);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * s * 0.85, Math.sin(a) * s * 0.85);
        ctx.lineTo(Math.cos(a) * s * 1.28, Math.sin(a) * s * 1.28);
        ctx.stroke();
      }
      ctx.restore();
    }

    ctx.strokeStyle = '#FFFDF6';
    ctx.fillStyle = '#FFFDF6';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const lw = Math.max(2.4, s * 0.085);
    ctx.lineWidth = lw;

    if (emblemType === 'trishul-damru') {
      // Trident shaft + prongs
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.92);
      ctx.lineTo(0, s * 0.92);
      ctx.moveTo(-s * 0.42, -s * 0.56);
      ctx.quadraticCurveTo(-s * 0.44, -s * 0.1, 0, -s * 0.12);
      ctx.quadraticCurveTo(s * 0.44, -s * 0.1, s * 0.42, -s * 0.56);
      ctx.stroke();
      // Damru hourglass waist
      ctx.fillStyle = palette.accentColor;
      ctx.beginPath();
      ctx.moveTo(-s * 0.28, s * 0.08);
      ctx.lineTo(s * 0.28, s * 0.08);
      ctx.lineTo(-s * 0.28, s * 0.46);
      ctx.lineTo(s * 0.28, s * 0.46);
      ctx.closePath();
      ctx.fill();
    } else if (emblemType === 'trinetra-tripundra') {
      // Three luminous Bhasma Tripundra bars
      for (const row of [-1, 0, 1]) {
        ctx.beginPath();
        ctx.roundRect(-s * 0.62, row * s * 0.26 - s * 0.06, s * 1.24, s * 0.12, s * 0.06);
        ctx.fill();
      }
      // Vertical fiery Third Eye (Trinetra)
      ctx.fillStyle = palette.primaryColor;
      ctx.beginPath();
      ctx.ellipse(0, 0, s * 0.14, s * 0.34 * (1 + bassForce * 0.22), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.075, 0, Math.PI * 2);
      ctx.fill();
    } else if (emblemType === 'nataraja-fire') {
      // Glowing Prabhamandala Flame Ring
      ctx.strokeStyle = palette.primaryColor;
      ctx.lineWidth = lw * 1.15;
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.72, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = palette.accentColor;
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2 + timeSec * 0.8;
        const fx = Math.cos(a) * s * 0.82;
        const fy = Math.sin(a) * s * 0.82;
        ctx.beginPath();
        ctx.arc(fx, fy, s * 0.075 * (1 + bassForce * 0.4), 0, Math.PI * 2);
        ctx.fill();
      }
      drawVectorSacredCrest(ctx, 0, s * 0.02, s * 0.9, palette.primaryColor, '#FFF9E8');
    } else if (emblemType === 'jyotirlinga-pillar') {
      // Infinite Light Jyotirlinga + Yonipeeth base
      const pillarGrad = ctx.createLinearGradient(0, -s * 0.85, 0, s * 0.55);
      pillarGrad.addColorStop(0, '#FFFFFF');
      pillarGrad.addColorStop(0.5, palette.accentColor);
      pillarGrad.addColorStop(1, palette.primaryColor);
      ctx.fillStyle = pillarGrad;
      ctx.beginPath();
      ctx.roundRect(-s * 0.28, -s * 0.62, s * 0.56, s * 1.02, [s * 0.28, s * 0.28, 6, 6]);
      ctx.fill();
      // Tripundra mark on Shivling
      ctx.fillStyle = 'rgba(10, 14, 24, 0.85)';
      for (let row = -1; row <= 1; row++) {
        ctx.fillRect(-s * 0.16, -s * 0.18 + row * s * 0.09, s * 0.32, s * 0.04);
      }
      // Base pedestal
      ctx.fillStyle = palette.secondaryColor;
      ctx.beginPath();
      ctx.roundRect(-s * 0.62, s * 0.42, s * 1.24, s * 0.18, s * 0.09);
      ctx.fill();
    } else if (emblemType === 'adiyogi-kailash') {
      // Sacred Mountain Peak + Crescent Crown
      ctx.fillStyle = 'rgba(226, 232, 240, 0.92)';
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.68);
      ctx.lineTo(s * 0.72, s * 0.54);
      ctx.lineTo(-s * 0.72, s * 0.54);
      ctx.closePath();
      ctx.fill();
      // Crescent moon above summit
      ctx.fillStyle = palette.accentColor;
      ctx.beginPath();
      ctx.arc(0, -s * 0.82, s * 0.19, 0.25 * Math.PI, 1.75 * Math.PI);
      ctx.fill();
    } else if (emblemType === 'chandrashekhar-moon') {
      // Luminous Crescent Moon + Tilak Bindu
      ctx.fillStyle = '#FFFDF5';
      ctx.beginPath();
      ctx.arc(-s * 0.05, 0, s * 0.62, 0.32 * Math.PI, 1.68 * Math.PI);
      ctx.arc(s * 0.18, 0, s * 0.48, 1.55 * Math.PI, 0.45 * Math.PI, true);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = palette.accentColor;
      ctx.beginPath();
      ctx.arc(s * 0.25, -s * 0.06, s * 0.11, 0, Math.PI * 2);
      ctx.fill();
    } else if (emblemType === 'vasuki-kundalini') {
      // Ascending S-curve Serpent Wave + Sahasrara Crown
      ctx.strokeStyle = palette.accentColor;
      ctx.lineWidth = lw * 1.1;
      ctx.beginPath();
      for (let i = 0; i <= 32; i++) {
        const t = i / 32;
        const y = s * (0.72 - t * 1.38);
        const x = Math.sin(t * Math.PI * 4 + timeSec * 3.5) * s * 0.34;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(0, -s * 0.74, s * 0.14 * (1 + bassForce * 0.25), 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Pranava Sacred Crest (vector geometry, Android WebView safe)
      drawVectorSacredCrest(ctx, 0, s * 0.02, s * 1.15, palette.primaryColor, '#FFF9E8');
    }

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
    particleMode: DivineParticleMode
  ): Particle {
    const colorIndex: 0 | 1 | 2 = Math.random() > 0.65 ? 2 : Math.random() > 0.35 ? 0 : 1;

    if (particleMode === 'rudra-embers') {
      return {
        x: Math.random() * width,
        y: height + Math.random() * 40,
        vx: (Math.random() - 0.5) * 48,
        vy: -(85 + Math.random() * 195),
        size: 10 + Math.random() * 16,
        alpha: 0.72 + Math.random() * 0.28,
        life: 0,
        maxLife: 2.5 + Math.random() * 3.0,
        colorIndex,
        angle: Math.random() * Math.PI * 2,
        radius: 0,
      };
    } else if (particleMode === 'vajra-lightning') {
      return {
        x: Math.random() * width,
        y: -20 - Math.random() * 40,
        vx: -55 + (Math.random() - 0.5) * 140,
        vy: 65 + Math.random() * 140,
        size: 9 + Math.random() * 15,
        alpha: 0.58 + Math.random() * 0.4,
        life: 0,
        maxLife: 2.6 + Math.random() * 2.8,
        colorIndex,
        angle: Math.random() * Math.PI * 2,
        radius: 0,
      };
    } else if (particleMode === 'golden-diyas') {
      return {
        x: Math.random() * width,
        y: height + Math.random() * 30,
        vx: (Math.random() - 0.5) * 32,
        vy: -(32 + Math.random() * 68),
        size: 14 + Math.random() * 18,
        alpha: 0.78 + Math.random() * 0.22,
        life: 0,
        maxLife: 4.0 + Math.random() * 3.5,
        colorIndex: Math.random() > 0.4 ? 2 : 0,
        angle: Math.random() * Math.PI * 2,
        radius: cx * 0 + cy * 0,
      };
    } else {
      // Cosmic Stardust
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 24,
        vy: -16 - Math.random() * 30,
        size: 9 + Math.random() * 14,
        alpha: 0.5 + Math.random() * 0.45,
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
    particleMode: DivineParticleMode,
    _palette: ResolvedPalette,
    settings: StudioSettings,
    bassForce: number,
    chapter: ChapterEvolutionState
  ): void {
    const targetCount = Math.min(
      MAX_PARTICLES,
      Math.floor((MAX_PARTICLES * settings.particleDensity * chapter.particleIntensityMultiplier) / 2)
    );
    while (this.particles.length < targetCount) {
      const p = this.spawnParticle(width, height, cx, cy, particleMode);
      p.life = Math.random() * p.maxLife * 0.6;
      if (particleMode === 'rudra-embers' || particleMode === 'golden-diyas') {
        p.y = Math.random() * height;
      }
      this.particles.push(p);
    }
    if (this.particles.length > targetCount) {
      this.particles.length = targetCount;
    }

    const speedBoost = (1 + bassForce * 1.4) * (0.85 + chapter.particleIntensityMultiplier * 0.25);
    const sizeScale = (0.75 + settings.glowStrength * 0.35) * (1 + bassForce * 0.28);

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      p.life += dt;

      if (p.life >= p.maxLife || p.x < -60 || p.x > width + 60 || p.y < -60 || p.y > height + 60) {
        this.particles[i] = this.spawnParticle(width, height, cx, cy, particleMode);
        continue;
      }

      p.angle += dt * (particleMode === 'golden-diyas' ? 1.5 : 2.4);
      const sway = particleMode === 'golden-diyas' ? Math.sin(p.angle) * 44 * dt : Math.sin(p.angle) * 28 * dt;
      p.x += p.vx * dt * speedBoost + sway;
      p.y += p.vy * dt * speedBoost;

      const lifeRatio = p.life / p.maxLife;
      const fade = lifeRatio < 0.15 ? lifeRatio / 0.15 : 1 - (lifeRatio - 0.15) / 0.85;
      const flicker = particleMode === 'golden-diyas' ? 0.78 + Math.sin(p.angle * 3.1) * 0.22 : 1;
      const alpha = Math.max(
        0,
        Math.min(1, p.alpha * fade * flicker * (0.65 + bassForce * 0.35))
      );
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
    timeSec: number,
    timeData: Uint8Array,
    palette: ResolvedPalette,
    settings: StudioSettings,
    bassForce: number,
    genreMode: GenreVisualizerMode | null,
    chapter: ChapterEvolutionState,
    ringScale = 1
  ): void {
    if (genreMode === 'meditation-rings') {
      this.drawMeditationRings(ctx, cx, cy, minDim, timeSec, palette, settings, bassForce);
      return;
    }
    if (genreMode === 'psy-spirals') {
      this.drawPsySpirals(ctx, cx, cy, minDim, timeSec, palette, settings, bassForce, chapter);
      this.drawCircularSpectrum(ctx, cx, cy, minDim, palette, settings, bassForce, ringScale);
      return;
    }
    if (genreMode === 'tandav-halos') {
      this.drawTandavHalos(ctx, cx, cy, minDim, palette, settings, bassForce);
      this.drawMirrorWave(ctx, width, height, timeData, palette, settings, bassForce);
      return;
    }

    const style = settings.visualizerStyle;
    if (style === 'circular' || style === 'both') {
      this.drawCircularSpectrum(ctx, cx, cy, minDim, palette, settings, bassForce, ringScale);
    }
    if (style === 'bars' || style === 'both') {
      this.drawBottomBars(ctx, width, height, palette, settings);
    }
    if (style === 'mirror') {
      this.drawMirrorWave(ctx, width, height, timeData, palette, settings, bassForce);
    }
  }

  private drawMeditationRings(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    minDim: number,
    timeSec: number,
    palette: ResolvedPalette,
    settings: StudioSettings,
    bassForce: number
  ): void {
    const ringCount = 5;
    const baseR = minDim * 0.21;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.globalCompositeOperation = 'lighter';

    for (let r = 0; r < ringCount; r++) {
      const ringRadius = baseR * (1 + r * 0.18) + bassForce * minDim * 0.014;
      const points = 72;
      ctx.beginPath();
      for (let i = 0; i <= points; i++) {
        const idx = i % points;
        const angle = (idx / points) * Math.PI * 2;
        const binIdx = Math.min(SMOOTH_BINS - 1, idx * 2 + r * 8);
        const val = this.smoothBins[binIdx];
        const amp = minDim * (0.012 + val * 0.022);
        const radius = ringRadius + Math.sin(angle * 4 + timeSec * (1.2 + r * 0.3)) * amp;
        const px = Math.cos(angle) * radius;
        const py = Math.sin(angle) * radius;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      const col = r % 2 === 0 ? palette.primaryColor : palette.secondaryColor;
      ctx.strokeStyle = this.hexToRgba(col, (0.58 - r * 0.08) * (0.65 + settings.glowStrength * 0.25));
      ctx.lineWidth = Math.max(1.6, minDim * 0.0024);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawPsySpirals(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    minDim: number,
    timeSec: number,
    palette: ResolvedPalette,
    settings: StudioSettings,
    bassForce: number,
    chapter: ChapterEvolutionState
  ): void {
    const startR = minDim * (0.21 + bassForce * 0.02);
    const maxR = minDim * 0.44;
    const steps = 68;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.globalCompositeOperation = 'lighter';

    for (const dir of [-1, 1]) {
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const bin = Math.min(SMOOTH_BINS - 1, Math.floor(t * 160));
        const val = this.smoothBins[bin];
        const angle = dir * (t * Math.PI * 4.5 + timeSec * 1.45 * chapter.rotationSpeedMultiplier);
        const rad = startR + t * (maxR - startR) + val * minDim * 0.04;
        const px = Math.cos(angle) * rad;
        const py = Math.sin(angle) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      const col = dir > 0 ? palette.primaryColor : palette.secondaryColor;
      ctx.strokeStyle = this.hexToRgba(col, Math.min(0.85, 0.35 + settings.glowStrength * 0.25));
      ctx.lineWidth = Math.max(2, minDim * 0.003);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawTandavHalos(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    minDim: number,
    palette: ResolvedPalette,
    settings: StudioSettings,
    bassForce: number
  ): void {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.globalCompositeOperation = 'lighter';
    for (let h = 0; h < 3; h++) {
      const bin = Math.min(SMOOTH_BINS - 1, 6 + h * 18);
      const energy = this.smoothBins[bin];
      const r = minDim * (0.24 + h * 0.075 + energy * 0.045 + bassForce * 0.02);
      ctx.strokeStyle = this.hexToRgba(
        h === 1 ? palette.accentColor : palette.primaryColor,
        Math.min(0.85, (0.48 - h * 0.1) * (0.7 + settings.glowStrength * 0.25))
      );
      ctx.lineWidth = Math.max(2, minDim * (0.004 - h * 0.0008));
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawCircularSpectrum(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    minDim: number,
    palette: ResolvedPalette,
    settings: StudioSettings,
    bassForce: number,
    ringScale = 1
  ): void {
    const barCount = 96;
    const baseRadius = minDim * (0.205 + bassForce * 0.03) * ringScale;
    const maxBarLen = minDim * (ringScale > 1.2 ? 0.085 : 0.14);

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
      const val = Math.max(this.smoothBins[binIdx], 0.09 + 0.05 * Math.sin(i * 0.45));
      const barLen = Math.max(5, Math.pow(val, 1.15) * maxBarLen);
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
        const val = Math.max(this.smoothBins[binIdx], 0.1 + 0.07 * Math.sin(i * 0.35));
        const barH = Math.max(6, Math.pow(val, 1.12) * maxBarHeight);
        const x = horizontalMargin + i * step + (step - barWidth) * 0.5;
        ctx.fillRect(x - 2, baseY - barH - 3, barWidth + 4, barH + 3);
      }
    }

    ctx.fillStyle = grad;
    for (let i = 0; i < barCount; i++) {
      const binIdx = Math.min(SMOOTH_BINS - 1, Math.floor((i / barCount) * 185) + 2);
      const val = Math.max(this.smoothBins[binIdx], 0.1 + 0.07 * Math.sin(i * 0.35));
      const barH = Math.max(6, Math.pow(val, 1.12) * maxBarHeight);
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
      const val = Math.max(this.smoothBins[binIdx], 0.08 + 0.06 * Math.cos(mirrorIdx * 4));
      const h = Math.max(4, val * amp * 1.1);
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
    bassForce: number,
    isUploadedOriginalMode = false
  ): void {
    const title = stripCanvasUnsafeEmojis(settings.trackTitle || '');
    const subtitle = stripCanvasUnsafeEmojis(settings.channelSubtitle || 'SHIVA FREQUENCY');
    const mantra =
      stripCanvasUnsafeEmojis(settings.mantraCaption || '') || 'OM NAMAH SHIVAYA';

    const isPortrait = height > width;
    const anchorY = isPortrait ? height * 0.74 : height * 0.75;
    const fontLoadedFlag =
      typeof document !== 'undefined' && document.fonts?.check('700 24px "Cinzel"') ? '1' : '0';
    const glowQ = Math.round(settings.glowStrength * 10);

    // 1. Large, Bold Top Branding ("SHIVA FREQUENCY" flanked by vector Trishuls, zero ?? emoji boxes)
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const brandSize = Math.round(minDim * (isPortrait ? 0.045 : 0.042)); // 36px-44px on 1280x720
    ctx.font = `800 ${brandSize}px "Cinzel", Georgia, serif`;
    ctx.shadowColor = 'rgba(0, 0, 0, 0.9)';
    ctx.shadowBlur = 16;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 3;

    const brandGrad = ctx.createLinearGradient(width * 0.25, 0, width * 0.75, 0);
    brandGrad.addColorStop(0, '#FDE68A');
    brandGrad.addColorStop(0.5, '#FFFFFF');
    brandGrad.addColorStop(1, '#F59E0B');
    ctx.fillStyle = brandGrad;

    const brandStr = 'SHIVA FREQUENCY';
    const trackedBrand = brandStr.split('').join('\u200A\u200A');
    const brandCenterY = Math.round(height * (isPortrait ? 0.035 : 0.045) + brandSize * 0.5);
    const measuredBrandW = Math.min(width * 0.76, ctx.measureText(trackedBrand).width);
    ctx.fillText(trackedBrand, width * 0.5, brandCenterY, width * 0.76);
    const trishulSize = Math.max(18, Math.round(brandSize * 0.9));
    const trishulOffset = measuredBrandW * 0.5 + trishulSize * 0.95;
    drawVectorTrishulIcon(ctx, width * 0.5 - trishulOffset, brandCenterY, trishulSize, '#FBBF24');
    drawVectorTrishulIcon(ctx, width * 0.5 + trishulOffset, brandCenterY, trishulSize, '#FBBF24');
    ctx.restore();

    // 2. Cached Track Title + Channel Subtitle (no full-screen haze overlay on original images)
    const titleKey = `${width}x${height}|${title}|${subtitle}|${palette.primaryColor}|${palette.secondaryColor}|${palette.accentColor}|${glowQ}|${fontLoadedFlag}|${isUploadedOriginalMode ? 1 : 0}`;
    if (titleKey !== this.titleCacheKey || !this.titleCacheCanvas) {
      this.titleCacheKey = titleKey;
      const topY = Math.max(0, Math.floor(anchorY - minDim * 0.18));
      const boxH = Math.min(height - topY, Math.ceil(minDim * 0.40));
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

        if (!isUploadedOriginalMode) {
          const scrimGrad = tCtx.createRadialGradient(
            width * 0.5,
            localAnchorY + minDim * 0.02,
            minDim * 0.05,
            width * 0.5,
            localAnchorY + minDim * 0.02,
            width * 0.48
          );
          scrimGrad.addColorStop(0, 'rgba(4, 6, 12, 0.75)');
          scrimGrad.addColorStop(1, 'rgba(4, 6, 12, 0)');
          tCtx.fillStyle = scrimGrad;
          tCtx.fillRect(0, 0, width, boxH);
        }

        if (title) {
          const titleSize = Math.round(minDim * (isPortrait ? 0.065 : 0.058)); // 32px-42px bold (~2.2x larger)
          tCtx.font = `700 ${titleSize}px "Cinzel", Georgia, serif`;
          tCtx.shadowColor = 'rgba(0, 0, 0, 0.96)';
          tCtx.shadowBlur = isUploadedOriginalMode ? 20 : 16 * settings.glowStrength;
          tCtx.fillStyle = '#FFFFFF';
          tCtx.fillText(title, width * 0.5, localAnchorY - minDim * 0.015, width * 0.90);
        }

        if (subtitle) {
          const subSize = Math.round(minDim * (isPortrait ? 0.028 : 0.024));
          const subY = localAnchorY + minDim * (isPortrait ? 0.062 : 0.058);
          tCtx.font = `700 ${subSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
          tCtx.shadowColor = isUploadedOriginalMode ? 'rgba(0, 0, 0, 0.95)' : palette.secondaryColor;
          tCtx.shadowBlur = isUploadedOriginalMode ? 14 : 10 * settings.glowStrength;
          tCtx.fillStyle = palette.accentColor;

          const tracked = subtitle.toUpperCase().split('').join('\u200A');
          tCtx.fillText(tracked, width * 0.5, subY, width * 0.85);
        }
      }
      this.titleCacheCanvas = tc;
    }

    ctx.drawImage(this.titleCacheCanvas, 0, this.titleCacheTop);

    // 3. Cached Sacred Mantra plate ("ॐ OM NAMAH SHIVAYA ॐ") drawn with gentle pulsing alpha
    if (mantra) {
      const mantraY = anchorY + minDim * (isPortrait ? 0.115 : 0.110);
      const mantraKey = `${width}x${height}|${mantra}|${palette.primaryColor}|${glowQ}|${fontLoadedFlag}`;
      if (mantraKey !== this.mantraCacheKey || !this.mantraCacheCanvas) {
        this.mantraCacheKey = mantraKey;
        const boxH = Math.ceil(minDim * 0.11);
        const topY = Math.max(0, Math.floor(mantraY - boxH * 0.5));
        this.mantraCacheTop = topY;

        const mc = this.mantraCacheCanvas || document.createElement('canvas');
        mc.width = width;
        mc.height = boxH;
        const mCtx = mc.getContext('2d');
        if (mCtx) {
          mCtx.clearRect(0, 0, width, boxH);
          const mantraSize = Math.round(minDim * (isPortrait ? 0.032 : 0.028)); // Large bold sacred chant
          mCtx.textAlign = 'center';
          mCtx.textBaseline = 'middle';
          mCtx.font = `600 ${mantraSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
          mCtx.shadowColor = 'rgba(0, 0, 0, 0.9)';
          mCtx.shadowBlur = 12 * settings.glowStrength;
          mCtx.fillStyle = '#FDE68A';
          mCtx.fillText(mantra, width * 0.5, mantraY - topY, width * 0.88);
        }
        this.mantraCacheCanvas = mc;
      }

      const mantraAlpha = Math.min(
        1,
        0.7 + 0.3 * (0.5 + 0.5 * Math.sin(timeSec * 2.1)) * (0.7 + bassForce * 0.4)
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
