import AsyncStorage from '@react-native-async-storage/async-storage';

import { Sensitivity } from '@/engine/events';
import { Session } from '@/engine/scoring';

const SESSIONS_KEY = 'ds.sessions.v1';
const SETTINGS_KEY = 'ds.settings.v1';

/** Drives kept on device; older ones fall off the end. */
const MAX_SESSIONS = 50;

export type Settings = {
  sensitivity: Sensitivity;
  /** How often the UI reads the engine, in Hz. The sensors always run at full rate. */
  uiUpdateHz: number;
};

export const DEFAULT_SETTINGS: Settings = {
  sensitivity: 'Normal',
  uiUpdateHz: 4,
};

export async function loadSessions(): Promise<Session[]> {
  try {
    const raw = await AsyncStorage.getItem(SESSIONS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function saveSessions(sessions: Session[]): Promise<void> {
  try {
    await AsyncStorage.setItem(SESSIONS_KEY, JSON.stringify(sessions.slice(0, MAX_SESSIONS)));
  } catch {
    // Storage is a convenience here — a failed write must never break a drive.
  }
}

export async function clearSessions(): Promise<void> {
  try {
    await AsyncStorage.removeItem(SESSIONS_KEY);
  } catch {
    // ignored
  }
}

export async function loadSettings(): Promise<Settings> {
  try {
    const raw = await AsyncStorage.getItem(SETTINGS_KEY);
    return raw ? { ...DEFAULT_SETTINGS, ...JSON.parse(raw) } : DEFAULT_SETTINGS;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export async function saveSettings(settings: Settings): Promise<void> {
  try {
    await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignored
  }
}
