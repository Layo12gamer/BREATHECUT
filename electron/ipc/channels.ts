/**
 * Explicit Electron IPC channel allowlist and payload validators.
 * Every renderer <-> main message MUST pass through these channels.
 */

export const IPC_CHANNELS = {
  // App / environment
  APP_GET_INFO: 'breathecut:app:get-info',
  APP_MENU_ACTION: 'breathecut:app:menu-action',

  // Project (.bcut) file operations
  PROJECT_OPEN_DIALOG: 'breathecut:project:open-dialog',
  PROJECT_READ_FILE: 'breathecut:project:read-file',
  PROJECT_SAVE: 'breathecut:project:save',
  PROJECT_SAVE_AS_DIALOG: 'breathecut:project:save-as-dialog',
  PROJECT_WRITE_RECOVERY: 'breathecut:project:write-recovery',
  PROJECT_READ_RECOVERY: 'breathecut:project:read-recovery',
  PROJECT_CLEAR_RECOVERY: 'breathecut:project:clear-recovery',

  // Linked media operations
  MEDIA_PICK_FILES: 'breathecut:media:pick-files',
  MEDIA_RELINK_DIALOG: 'breathecut:media:relink-dialog',
  MEDIA_CHECK_PATHS: 'breathecut:media:check-paths',
  MEDIA_STAT_FILE: 'breathecut:media:stat-file',
  MEDIA_REGISTER_PREVIEW_PATH: 'breathecut:media:register-preview-path',

  // Native FFmpeg discovery (read-only status in 0.1)
  RENDER_GET_BACKEND_STATUS: 'breathecut:render:get-backend-status',
} as const;

export type IpcChannel = (typeof IPC_CHANNELS)[keyof typeof IPC_CHANNELS];

const MAX_PROJECT_BYTES = 64 * 1024 * 1024; // 64 MB safety cap for .bcut JSON

export function assertNonEmptyString(value: unknown, label: string): string {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new Error(`Invalid IPC argument: ${label} must be a non-empty string.`);
  }
  if (value.includes('\0')) {
    throw new Error(`Invalid IPC argument: ${label} contains forbidden null byte.`);
  }
  return value;
}

export function assertProjectJson(value: unknown): string {
  if (typeof value !== 'string') {
    throw new Error('Invalid IPC argument: project content must be a string.');
  }
  if (Buffer.byteLength(value, 'utf8') > MAX_PROJECT_BYTES) {
    throw new Error('Invalid IPC argument: project file exceeds maximum allowed size (64 MB).');
  }
  return value;
}

export function assertStringArray(value: unknown, label: string, maxItems = 2000): string[] {
  if (!Array.isArray(value)) {
    throw new Error(`Invalid IPC argument: ${label} must be an array.`);
  }
  if (value.length > maxItems) {
    throw new Error(`Invalid IPC argument: ${label} exceeds maximum item count (${maxItems}).`);
  }
  return value.map((item, idx) => assertNonEmptyString(item, `${label}[${idx}]`));
}
