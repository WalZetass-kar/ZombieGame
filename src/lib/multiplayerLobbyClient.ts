export function getOrCreateLocalMpPlayerId(firebaseUid?: string | null): string {
  if (typeof window !== 'undefined') {
    try {
      const qId = new URLSearchParams(window.location.search).get('mpId');
      if (qId && qId.trim()) {
        return qId.trim().slice(0, 64);
      }
    } catch {
      // ignore query param parse error
    }
  }
  if (firebaseUid && firebaseUid !== 'offline_local_uid') {
    return firebaseUid;
  }
  if (typeof window !== 'undefined') {
    try {
      const existing = window.localStorage.getItem('afterfall_mp_player_id');
      if (existing && existing.trim()) {
        return existing.trim();
      }
      const generated = `af_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-4)}`;
      window.localStorage.setItem('afterfall_mp_player_id', generated);
      return generated;
    } catch {
      // ignore storage error
    }
  }
  return `af_${Math.random().toString(36).slice(2, 10)}`;
}

export function getInitialMpUsername(fallbackName: string): string {
  if (typeof window !== 'undefined') {
    try {
      const qUser = new URLSearchParams(window.location.search).get('mpUser');
      if (qUser && qUser.trim()) {
        return qUser.trim().slice(0, 28);
      }
    } catch {
      // ignore
    }
  }
  return fallbackName;
}
