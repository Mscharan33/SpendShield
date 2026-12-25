import { AppState } from '../types';
import { createSeedState } from '../data/seed';

const STORAGE_KEY = 'spendshield_mvp_state_v1';

export function loadState(): AppState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createSeedState();
    const parsed = JSON.parse(raw) as AppState;
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.transactions)) {
      return createSeedState();
    }
    return {
      ...createSeedState(),
      ...parsed,
      profile: {
        ...createSeedState().profile,
        ...(parsed.profile ?? {}),
      },
    };
  } catch {
    return createSeedState();
  }
}

export function saveState(state: AppState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors gracefully in MVP
  }
}

export function clearState(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}
