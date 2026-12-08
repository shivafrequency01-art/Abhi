/**
 * Android-WebView-safe canvas typography & vector symbol helpers.
 *
 * Strips raw Unicode emojis (🔱, 🔔, 🎬, 🔥, etc.) and Devanagari glyph fallbacks
 * that render as "??" boxes in mobile WebView Canvas `fillText`, replacing them
 * with crisp procedural vector geometry (Trishul, Bell, Sacred Bindu Crescent).
 */

const CANVAS_UNSAFE_EMOJI_REGEX =
  /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE00}-\u{FE0F}\u{200D}\u0950]/gu;

export function stripCanvasUnsafeEmojis(text: string): string {
  return (text || '')
    .replace(CANVAS_UNSAFE_EMOJI_REGEX, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export function drawVectorTrishulIcon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  color: string
): void {
  const s = size * 0.5;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(1.5, size * 0.1);

  // Center shaft & top spearhead
  ctx.beginPath();
  ctx.moveTo(0, -s * 0.95);
  ctx.lineTo(0, s * 0.95);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(0, -s * 1.05);
  ctx.lineTo(s * 0.16, -s * 0.65);
  ctx.lineTo(-s * 0.16, -s * 0.65);
  ctx.closePath();
  ctx.fill();

  // Outer curved prongs
  ctx.beginPath();
  ctx.moveTo(-s * 0.58, -s * 0.68);
  ctx.quadraticCurveTo(-s * 0.62, -s * 0.05, 0, -s * 0.08);
  ctx.quadraticCurveTo(s * 0.62, -s * 0.05, s * 0.58, -s * 0.68);
  ctx.stroke();

  // Prong tips
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(dir * s * 0.58, -s * 0.8);
    ctx.lineTo(dir * s * 0.68, -s * 0.54);
    ctx.lineTo(dir * s * 0.48, -s * 0.56);
    ctx.closePath();
    ctx.fill();
  }

  // Damaru crossbar
  ctx.beginPath();
  ctx.moveTo(-s * 0.24, s * 0.35);
  ctx.lineTo(s * 0.24, s * 0.35);
  ctx.stroke();

  ctx.restore();
}

export function drawVectorBellIcon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  color: string
): void {
  const s = size * 0.5;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Bell dome
  ctx.beginPath();
  ctx.moveTo(-s * 0.72, s * 0.42);
  ctx.quadraticCurveTo(-s * 0.56, s * 0.22, -s * 0.52, -s * 0.22);
  ctx.arc(0, -s * 0.22, s * 0.52, Math.PI, 0, false);
  ctx.quadraticCurveTo(s * 0.56, s * 0.22, s * 0.72, s * 0.42);
  ctx.closePath();
  ctx.fill();

  // Top handle dot
  ctx.beginPath();
  ctx.arc(0, -s * 0.82, s * 0.14, 0, Math.PI * 2);
  ctx.fill();

  // Bottom clapper
  ctx.beginPath();
  ctx.arc(0, s * 0.64, s * 0.18, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export function drawVectorSacredCrest(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  primaryColor: string,
  accentColor: string
): void {
  const s = size * 0.5;
  ctx.save();
  ctx.translate(cx, cy);

  // Outer sacred diamond halo
  ctx.strokeStyle = primaryColor;
  ctx.lineWidth = Math.max(2, s * 0.07);
  ctx.beginPath();
  ctx.arc(0, 0, s * 0.86, 0, Math.PI * 2);
  ctx.stroke();

  // Glowing Crescent Cup (Chandrabindu)
  ctx.fillStyle = accentColor;
  ctx.beginPath();
  ctx.arc(0, s * 0.08, s * 0.48, 0.18 * Math.PI, 0.82 * Math.PI);
  ctx.arc(0, -s * 0.02, s * 0.42, 0.82 * Math.PI, 0.18 * Math.PI, true);
  ctx.closePath();
  ctx.fill();

  // Bindu (Third-Eye Flame / Light Point)
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(0, -s * 0.18, s * 0.14, 0, Math.PI * 2);
  ctx.fill();

  // Center Trishul accent inside crest
  drawVectorTrishulIcon(ctx, 0, s * 0.04, s * 0.92, accentColor);

  ctx.restore();
}
