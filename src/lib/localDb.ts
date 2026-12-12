import { INITIAL_DATABASE_STATE } from '../data/seedData';
import { DatabaseState, SyncQueueItem } from '../types/cbt';

const LOCAL_STORAGE_KEY = 'cbt_sekolah_local_first_v1';
const IDB_NAME = 'cbt_sekolah_local_db';
const IDB_VERSION = 1;
const IDB_STORE = 'kv_store';
const IDB_STATE_KEY = 'app_state';
const CHANNEL_NAME = 'cbt_local_first_channel';

let broadcastChannel: BroadcastChannel | null = null;
try {
  if (typeof BroadcastChannel !== 'undefined') {
    broadcastChannel = new BroadcastChannel(CHANNEL_NAME);
  }
} catch {
  broadcastChannel = null;
}

function openIDB(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const request = indexedDB.open(IDB_NAME, IDB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function readFromIDB(): Promise<DatabaseState | null> {
  const db = await openIDB();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.get(IDB_STATE_KEY);
      req.onsuccess = () => resolve((req.result as DatabaseState) ?? null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function writeToIDB(state: DatabaseState): Promise<void> {
  const db = await openIDB();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      store.put(state, IDB_STATE_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

function getEnvOrQuerySupabaseConfig(): {
  url: string;
  anonKey: string;
  fromQuery: boolean;
} {
  const envUrl = (import.meta.env.VITE_SUPABASE_URL ?? '').trim();
  const envKey = (import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim();
  let queryUrl = '';
  let queryKey = '';
  if (typeof window !== 'undefined') {
    try {
      const params = new URLSearchParams(window.location.search);
      queryUrl = (params.get('sb_url') ?? '').trim();
      queryKey = (params.get('sb_key') ?? '').trim();
    } catch {
      // Ignore invalid URLSearchParams
    }
  }
  const fromQuery = Boolean(queryUrl && queryKey);
  return {
    url: fromQuery ? queryUrl : envUrl,
    anonKey: fromQuery ? queryKey : envKey,
    fromQuery,
  };
}

export function loadLocalStateSync(): DatabaseState {
  const fallbackCloud = getEnvOrQuerySupabaseConfig();
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<DatabaseState>;
      const parsedUrl = parsed.supabaseConfig?.url?.trim() || '';
      const parsedKey = parsed.supabaseConfig?.anonKey?.trim() || '';
      return {
        ...INITIAL_DATABASE_STATE,
        ...parsed,
        schoolProfile: {
          ...INITIAL_DATABASE_STATE.schoolProfile,
          ...(parsed.schoolProfile ?? {}),
        },
        supabaseConfig: {
          ...INITIAL_DATABASE_STATE.supabaseConfig,
          ...(parsed.supabaseConfig ?? {}),
          url: fallbackCloud.fromQuery
            ? fallbackCloud.url
            : parsedUrl || fallbackCloud.url,
          anonKey: fallbackCloud.fromQuery
            ? fallbackCloud.anonKey
            : parsedKey || fallbackCloud.anonKey,
        },
        students: parsed.students ?? INITIAL_DATABASE_STATE.students,
        subjects: parsed.subjects ?? INITIAL_DATABASE_STATE.subjects,
        questions: parsed.questions ?? INITIAL_DATABASE_STATE.questions,
        sessions: parsed.sessions ?? INITIAL_DATABASE_STATE.sessions,
        syncQueue: parsed.syncQueue ?? [],
      };
    }
  } catch {
    // Fallback to initial seed state if localStorage is corrupted
  }
  const initialWithEnv: DatabaseState = {
    ...INITIAL_DATABASE_STATE,
    supabaseConfig: {
      ...INITIAL_DATABASE_STATE.supabaseConfig,
      url: fallbackCloud.url || INITIAL_DATABASE_STATE.supabaseConfig.url,
      anonKey: fallbackCloud.anonKey || INITIAL_DATABASE_STATE.supabaseConfig.anonKey,
    },
  };
  saveLocalState(initialWithEnv, false);
  return initialWithEnv;
}

export async function hydrateFromIDB(): Promise<DatabaseState | null> {
  const fallbackCloud = getEnvOrQuerySupabaseConfig();
  const idbState = await readFromIDB();
  if (idbState) {
    const merged: DatabaseState = {
      ...INITIAL_DATABASE_STATE,
      ...idbState,
      schoolProfile: {
        ...INITIAL_DATABASE_STATE.schoolProfile,
        ...(idbState.schoolProfile ?? {}),
      },
      supabaseConfig: {
        ...INITIAL_DATABASE_STATE.supabaseConfig,
        ...(idbState.supabaseConfig ?? {}),
        url: fallbackCloud.fromQuery
          ? fallbackCloud.url
          : idbState.supabaseConfig?.url?.trim() || fallbackCloud.url,
        anonKey: fallbackCloud.fromQuery
          ? fallbackCloud.anonKey
          : idbState.supabaseConfig?.anonKey?.trim() || fallbackCloud.anonKey,
      },
    };
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(merged));
    } catch {
      // Ignore quota warnings
    }
    return merged;
  }
  const current = loadLocalStateSync();
  await writeToIDB(current);
  return current;
}

export function saveLocalState(
  state: DatabaseState,
  notifyTabs = true
): void {
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Fallback strictly to IndexedDB if localStorage hits quota
  }
  void writeToIDB(state);
  if (notifyTabs && broadcastChannel) {
    try {
      broadcastChannel.postMessage({ type: 'STATE_UPDATED', timestamp: Date.now() });
    } catch {
      // Ignore closed channel
    }
  }
}

export function subscribeCrossTabUpdates(onUpdate: () => void): () => void {
  const handleStorage = (e: StorageEvent) => {
    if (e.key === LOCAL_STORAGE_KEY) onUpdate();
  };
  const handleBroadcast = () => onUpdate();

  window.addEventListener('storage', handleStorage);
  broadcastChannel?.addEventListener('message', handleBroadcast);

  return () => {
    window.removeEventListener('storage', handleStorage);
    broadcastChannel?.removeEventListener('message', handleBroadcast);
  };
}

export function enqueueSyncItem(
  queue: SyncQueueItem[],
  entity: SyncQueueItem['entity'],
  action: SyncQueueItem['action'],
  recordId: string
): SyncQueueItem[] {
  const existingIdx = queue.findIndex(
    (item) => item.entity === entity && item.recordId === recordId
  );
  const newItem: SyncQueueItem = {
    id: `${entity}:${recordId}`,
    entity,
    action,
    recordId,
    createdAt: new Date().toISOString(),
    attempts: 0,
  };
  if (existingIdx >= 0) {
    const next = [...queue];
    next[existingIdx] = newItem;
    return next;
  }
  return [...queue, newItem];
}
