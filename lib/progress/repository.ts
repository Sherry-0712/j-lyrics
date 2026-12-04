import { emptyProgress, normalizeProgress, type ProgressState } from './state';

/**
 * Where a learner's progress lives. The MVP keeps it in the browser; a cloud
 * implementation (Supabase, after login) can replace it without changing the UI.
 * Both methods are async so a network store fits the same shape.
 */
export interface ProgressRepository {
  load(): Promise<ProgressState>;
  save(state: ProgressState): Promise<void>;
}

const KEY = 'jlyrics:progress:v1';

/** Browser-only storage. Private mode or a full disk never breaks the app: it just stops saving. */
export class LocalProgressRepository implements ProgressRepository {
  constructor(private readonly storage: Pick<Storage, 'getItem' | 'setItem'> | null = safeLocalStorage()) {}

  async load(): Promise<ProgressState> {
    try {
      const raw = this.storage?.getItem(KEY);
      return raw ? normalizeProgress(JSON.parse(raw)) : emptyProgress();
    } catch {
      return emptyProgress();
    }
  }

  async save(state: ProgressState): Promise<void> {
    try {
      this.storage?.setItem(KEY, JSON.stringify(state));
    } catch {
      /* storage full or blocked: keep working in memory */
    }
  }
}

/** Keeps progress in memory only; used in tests and on the server. */
export class MemoryProgressRepository implements ProgressRepository {
  private state = emptyProgress();
  async load() {
    return this.state;
  }
  async save(state: ProgressState) {
    this.state = state;
  }
}

function safeLocalStorage(): Storage | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
}
