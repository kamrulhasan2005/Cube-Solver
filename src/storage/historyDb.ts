import { AppSettings, PracticeProgress, SolveRecord } from '../types/cube';

const DB_NAME = 'cube-master-db';
const DB_VERSION = 1;
const STORE_HISTORY = 'solveHistory';
const LS_HISTORY_KEY = 'cube-master-history-v1';
const LS_SETTINGS_KEY = 'cube-master-settings-v1';
const LS_PRACTICE_KEY = 'cube-master-practice-v1';

function openDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_HISTORY)) {
          db.createObjectStore(STORE_HISTORY, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function loadSolveHistory(): Promise<SolveRecord[]> {
  const db = await openDb();
  if (db) {
    try {
      const records = await new Promise<SolveRecord[]>((resolve, reject) => {
        const tx = db.transaction(STORE_HISTORY, 'readonly');
        const store = tx.objectStore(STORE_HISTORY);
        const req = store.getAll();
        req.onsuccess = () => resolve((req.result as SolveRecord[]) || []);
        req.onerror = () => reject(req.error);
      });
      return records.sort((a, b) => b.timestamp - a.timestamp);
    } catch {
      // Fall back to localStorage
    }
  }

  try {
    const raw = localStorage.getItem(LS_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as SolveRecord[];
    return parsed.sort((a, b) => b.timestamp - a.timestamp);
  } catch {
    return [];
  }
}

export async function saveSolveRecord(record: SolveRecord): Promise<void> {
  const db = await openDb();
  if (db) {
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_HISTORY, 'readwrite');
        tx.objectStore(STORE_HISTORY).put(record);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch {
      // Fallback below
    }
  }

  try {
    const existing = await loadSolveHistoryFallback();
    const updated = [record, ...existing.filter((r) => r.id !== record.id)].slice(0, 500);
    localStorage.setItem(LS_HISTORY_KEY, JSON.stringify(updated));
  } catch {
    // Ignore storage quota errors
  }
}

function loadSolveHistoryFallback(): SolveRecord[] {
  try {
    const raw = localStorage.getItem(LS_HISTORY_KEY);
    return raw ? (JSON.parse(raw) as SolveRecord[]) : [];
  } catch {
    return [];
  }
}

export async function deleteSolveRecord(id: string): Promise<void> {
  const db = await openDb();
  if (db) {
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_HISTORY, 'readwrite');
        tx.objectStore(STORE_HISTORY).delete(id);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch {
      // Ignore
    }
  }

  try {
    const existing = loadSolveHistoryFallback();
    localStorage.setItem(
      LS_HISTORY_KEY,
      JSON.stringify(existing.filter((r) => r.id !== id))
    );
  } catch {
    // Ignore
  }
}

export async function clearSolveHistory(): Promise<void> {
  const db = await openDb();
  if (db) {
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_HISTORY, 'readwrite');
        tx.objectStore(STORE_HISTORY).clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch {
      // Ignore
    }
  }

  try {
    localStorage.removeItem(LS_HISTORY_KEY);
  } catch {
    // Ignore
  }
}

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'dark',
  language: 'en',
  animationSpeed: 1.0,
  defaultSolverMode: 'auto',
  inspectionEnabled: false,
  inspectionSeconds: 15,
};

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(LS_SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<AppSettings>) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(LS_SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore
  }
}

export function loadPracticeProgress(): PracticeProgress {
  try {
    const raw = localStorage.getItem(LS_PRACTICE_KEY);
    if (!raw) return { completedExercises: [], practicedMoves: {} };
    return JSON.parse(raw) as PracticeProgress;
  } catch {
    return { completedExercises: [], practicedMoves: {} };
  }
}

export function savePracticeProgress(progress: PracticeProgress): void {
  try {
    localStorage.setItem(LS_PRACTICE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore
  }
}
