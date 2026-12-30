export interface HistoryEntry<T> {
  readonly label: string;
  readonly snapshot: T;
  readonly timestamp: number;
}

/**
 * Bounded immutable undo/redo history manager.
 */
export class CommandStack<T> {
  private past: HistoryEntry<T>[] = [];
  private future: HistoryEntry<T>[] = [];
  private readonly maxDepth: number;

  constructor(maxDepth = 80) {
    this.maxDepth = maxDepth;
  }

  push(label: string, previousSnapshot: T): void {
    this.past.push({
      label,
      snapshot: previousSnapshot,
      timestamp: Date.now(),
    });
    if (this.past.length > this.maxDepth) {
      this.past.shift();
    }
    this.future = [];
  }

  undo(currentSnapshot: T): { readonly entry: HistoryEntry<T> } | null {
    const previous = this.past.pop();
    if (!previous) return null;
    this.future.push({
      label: previous.label,
      snapshot: currentSnapshot,
      timestamp: Date.now(),
    });
    return { entry: previous };
  }

  redo(currentSnapshot: T): { readonly entry: HistoryEntry<T> } | null {
    const next = this.future.pop();
    if (!next) return null;
    this.past.push({
      label: next.label,
      snapshot: currentSnapshot,
      timestamp: Date.now(),
    });
    return { entry: next };
  }

  canUndo(): boolean {
    return this.past.length > 0;
  }

  canRedo(): boolean {
    return this.future.length > 0;
  }

  peekUndoLabel(): string | null {
    return this.past.length > 0 ? this.past[this.past.length - 1].label : null;
  }

  peekRedoLabel(): string | null {
    return this.future.length > 0 ? this.future[this.future.length - 1].label : null;
  }

  listHistory(limit = 20): {
    past: ReadonlyArray<{ label: string; timestamp: number }>;
    future: ReadonlyArray<{ label: string; timestamp: number }>;
  } {
    return {
      past: this.past
        .slice(-limit)
        .reverse()
        .map((e) => ({ label: e.label, timestamp: e.timestamp })),
      future: this.future
        .slice(-limit)
        .reverse()
        .map((e) => ({ label: e.label, timestamp: e.timestamp })),
    };
  }

  clear(): void {
    this.past = [];
    this.future = [];
  }
}
