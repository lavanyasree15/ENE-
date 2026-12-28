import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export const MEDIA_ROOT = path.resolve(process.cwd(), 'data', 'dreamspace-media');

const MEDIA_SECRET =
  process.env.JWT_SECRET && process.env.JWT_SECRET.length >= 16
    ? `ds-media:${process.env.JWT_SECRET}`
    : `ds-media:${crypto.randomBytes(32).toString('hex')}`;

const ALLOWED_IMAGE_MIME = new Map<string, string>([
  ['image/jpeg', '.jpg'],
  ['image/jpg', '.jpg'],
  ['image/png', '.png'],
  ['image/webp', '.webp'],
]);

const ALLOWED_VIDEO_MIME = new Map<string, string>([
  ['video/mp4', '.mp4'],
  ['video/webm', '.webm'],
]);

export function ensureEventMediaDir(eventId: string): string {
  const safeEventId = sanitizeSegment(eventId);
  if (!safeEventId) {
    throw new Error('Invalid event identifier for media storage.');
  }
  const dir = path.resolve(MEDIA_ROOT, safeEventId);
  if (!dir.startsWith(MEDIA_ROOT + path.sep)) {
    throw new Error('Invalid media directory path.');
  }
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

export function sanitizeSegment(value: string): string {
  const cleaned = path.basename(String(value || '')).replace(/[^a-zA-Z0-9._-]/g, '');
  if (!cleaned || cleaned === '.' || cleaned === '..') return '';
  return cleaned;
}

export function resolveMediaFilePath(eventId: string, filename: string): string | null {
  const safeEventId = sanitizeSegment(eventId);
  const safeFilename = sanitizeSegment(filename);
  if (!safeEventId || !safeFilename) return null;
  const full = path.resolve(MEDIA_ROOT, safeEventId, safeFilename);
  if (!full.startsWith(MEDIA_ROOT + path.sep)) return null;
  return full;
}

export function parseDataUrl(dataUrl: string): { mimeType: string; buffer: Buffer } | null {
  const match = /^data:([a-zA-Z0-9/+.-]+);base64,([A-Za-z0-9+/=\s]+)$/.exec(dataUrl.trim());
  if (!match) return null;
  const mimeType = match[1].toLowerCase();
  const buffer = Buffer.from(match[2].replace(/\s+/g, ''), 'base64');
  return { mimeType, buffer };
}

export function saveVenueImageFile(
  eventId: string,
  dataUrl: string,
  prefix = 'venue'
): { filename: string; mimeType: string; sizeBytes: number; fullPath: string } {
  const parsed = parseDataUrl(dataUrl);
  if (!parsed) {
    throw new Error('Uploaded image must be a valid base64 data URL.');
  }
  const ext = ALLOWED_IMAGE_MIME.get(parsed.mimeType);
  if (!ext) {
    throw new Error('Only JPEG, PNG, and WebP venue photos are supported.');
  }
  const maxBytes = 8 * 1024 * 1024;
  if (parsed.buffer.length === 0 || parsed.buffer.length > maxBytes) {
    throw new Error('Each venue photograph must be under 8 MB.');
  }
  const dir = ensureEventMediaDir(eventId);
  const filename = `${sanitizeSegment(prefix)}_${crypto.randomBytes(6).toString('hex')}${ext}`;
  const fullPath = path.resolve(dir, filename);
  if (!fullPath.startsWith(MEDIA_ROOT + path.sep)) {
    throw new Error('Invalid image storage path.');
  }
  fs.writeFileSync(fullPath, parsed.buffer);
  return {
    filename,
    mimeType: parsed.mimeType === 'image/jpg' ? 'image/jpeg' : parsed.mimeType,
    sizeBytes: parsed.buffer.length,
    fullPath,
  };
}

export function saveGeneratedBinary(
  eventId: string,
  buffer: Buffer,
  mimeType: string,
  prefix: string
): { filename: string; mimeType: string; sizeBytes: number; fullPath: string } {
  const normalizedMime = mimeType.toLowerCase();
  const ext = ALLOWED_IMAGE_MIME.get(normalizedMime) || ALLOWED_VIDEO_MIME.get(normalizedMime) || '.bin';
  if (ext === '.bin') {
    throw new Error(`Unsupported media format: ${mimeType}`);
  }
  const dir = ensureEventMediaDir(eventId);
  const filename = `${sanitizeSegment(prefix)}_${crypto.randomBytes(6).toString('hex')}${ext}`;
  const fullPath = path.resolve(dir, filename);
  if (!fullPath.startsWith(MEDIA_ROOT + path.sep)) {
    throw new Error('Invalid generated media path.');
  }
  fs.writeFileSync(fullPath, buffer);
  return {
    filename,
    mimeType: normalizedMime === 'image/jpg' ? 'image/jpeg' : normalizedMime,
    sizeBytes: buffer.length,
    fullPath,
  };
}

export function readMediaAsBase64(
  eventId: string,
  filename: string
): { base64: string; mimeType: string } | null {
  const fullPath = resolveMediaFilePath(eventId, filename);
  if (!fullPath || !fs.existsSync(fullPath)) return null;
  const ext = path.extname(fullPath).toLowerCase();
  const mimeType =
    ext === '.png'
      ? 'image/png'
      : ext === '.webp'
      ? 'image/webp'
      : ext === '.mp4'
      ? 'video/mp4'
      : ext === '.webm'
      ? 'video/webm'
      : 'image/jpeg';
  const base64 = fs.readFileSync(fullPath).toString('base64');
  return { base64, mimeType };
}

export function deleteMediaFile(eventId: string, filename: string): void {
  const fullPath = resolveMediaFilePath(eventId, filename);
  if (!fullPath) return;
  try {
    if (fs.existsSync(fullPath)) {
      fs.unlinkSync(fullPath);
    }
  } catch {
    // Ignore cleanup errors on ephemeral disk
  }
}

export function getMimeFromFilename(filename: string): string {
  const ext = path.extname(filename).toLowerCase();
  if (ext === '.png') return 'image/png';
  if (ext === '.webp') return 'image/webp';
  if (ext === '.mp4') return 'video/mp4';
  if (ext === '.webm') return 'video/webm';
  return 'image/jpeg';
}

export function signMediaUrl(eventId: string, filename: string, ownerId: string): string {
  const exp = Math.floor(Date.now() / 1000) + 60 * 60 * 12; // 12 hours
  const payload = `${eventId}:${filename}:${ownerId}:${exp}`;
  const sig = crypto
    .createHmac('sha256', MEDIA_SECRET)
    .update(payload)
    .digest('base64url');
  return `/api/dreamspace/media/${encodeURIComponent(eventId)}/${encodeURIComponent(filename)}?exp=${exp}&uid=${encodeURIComponent(ownerId)}&sig=${sig}`;
}

export function verifyMediaSignature(
  eventId: string,
  filename: string,
  ownerId: string,
  expStr: string,
  sig: string
): boolean {
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || exp < Math.floor(Date.now() / 1000)) return false;
  if (!ownerId || !sig) return false;
  const payload = `${eventId}:${filename}:${ownerId}:${exp}`;
  const expected = crypto
    .createHmac('sha256', MEDIA_SECRET)
    .update(payload)
    .digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}
