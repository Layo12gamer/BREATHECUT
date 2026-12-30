import type { MediaType } from '../../types/media';

export const SUPPORTED_EXTENSIONS: Record<MediaType, ReadonlyArray<string>> = {
  video: ['mp4', 'mov', 'mkv', 'webm', 'avi', 'm4v', 'mts', 'm2ts', 'wmv', 'flv'],
  audio: ['wav', 'mp3', 'aac', 'm4a', 'flac', 'ogg', 'opus', 'wma', 'aiff'],
  image: ['png', 'jpg', 'jpeg', 'webp', 'bmp', 'gif', 'tif', 'tiff'],
};

export const ALL_SUPPORTED_EXTENSIONS: ReadonlyArray<string> = [
  ...SUPPORTED_EXTENSIONS.video,
  ...SUPPORTED_EXTENSIONS.audio,
  ...SUPPORTED_EXTENSIONS.image,
];

export const ACCEPT_ATTRIBUTE = [
  ...ALL_SUPPORTED_EXTENSIONS.map((ext) => `.${ext}`),
  'video/*',
  'audio/*',
  'image/*',
].join(',');

export function getExtension(filename: string): string {
  const idx = filename.lastIndexOf('.');
  if (idx < 0) return '';
  return filename.slice(idx + 1).toLowerCase();
}

export function detectMediaType(filename: string): MediaType | null {
  const ext = getExtension(filename);
  if (SUPPORTED_EXTENSIONS.video.includes(ext)) return 'video';
  if (SUPPORTED_EXTENSIONS.audio.includes(ext)) return 'audio';
  if (SUPPORTED_EXTENSIONS.image.includes(ext)) return 'image';
  return null;
}

export function isIsoBmffContainer(filename: string): boolean {
  const ext = getExtension(filename);
  return ext === 'mp4' || ext === 'mov' || ext === 'm4v' || ext === 'm4a';
}

export function normalizePathKey(originalPath: string): string {
  return originalPath.replace(/\\/g, '/').trim().toLowerCase();
}
