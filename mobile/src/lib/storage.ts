import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppState } from '../types';
import { createEmptyState, createSeedState } from '../data/seed';
import { rollForwardSubscriptions } from './finance';

const STORAGE_KEY = 'spendshield_mvp_state_v1';
const BACKUP_KEY = `${STORAGE_KEY}_unreadable_backup`;

const LIST_KEYS = [
  'accounts',
  'transactions',
  'budgets',
  'goals',
  'subscriptions',
  'loans',
] as const;

export interface LoadResult {
  state: AppState;
  /** Set when saved data could not be read and sample data is shown instead. */
  warning?: string;
  /** False when the saved data could not be preserved, so it must not be overwritten. */
  canSave: boolean;
}

function firstRunState(): AppState {
  // A new install starts empty. The welcome tour offers sample data if the user wants a look around.
  const empty = createEmptyState('', 'IT Employee');
  return { ...empty, profile: { ...empty.profile, hasCompletedOnboarding: false } };
}

export async function loadState(): Promise<LoadResult> {
  let raw: string | null;
  try {
    raw = await AsyncStorage.getItem(STORAGE_KEY);
  } catch {
    return {
      state: createSeedState(),
      warning: 'Could not read saved data. Showing sample data; changes will not be saved.',
      canSave: false,
    };
  }
  if (!raw) return { state: firstRunState(), canSave: true };

  try {
    const parsed = JSON.parse(raw) as AppState;
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      LIST_KEYS.some((key) => !Array.isArray(parsed[key]))
    ) {
      throw new Error('Unexpected saved data shape');
    }
    const state: AppState = {
      ...parsed,
      profile: { ...createSeedState().profile, ...(parsed.profile ?? {}) },
      subscriptions: rollForwardSubscriptions(parsed.subscriptions),
    };
    return { state, canSave: true };
  } catch {
    let backedUp = false;
    try {
      await AsyncStorage.setItem(BACKUP_KEY, raw);
      backedUp = true;
    } catch {
      // Leave the original in place; canSave stays false below.
    }
    return {
      state: createSeedState(),
      warning: backedUp
        ? 'Saved data was unreadable. It has been backed up and sample data is shown.'
        : 'Saved data was unreadable. Changes will not be saved, to protect it.',
      canSave: backedUp,
    };
  }
}

/** Returns false when the write failed, so the UI can tell the user. */
export async function saveState(state: AppState): Promise<boolean> {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export async function clearState(): Promise<void> {
  try {
    await AsyncStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}
