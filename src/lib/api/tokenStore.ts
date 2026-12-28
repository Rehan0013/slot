declare global {
  var __revokedTokenJtis: Map<string, number> | undefined;
}

function getStore(): Map<string, number> {
  if (!globalThis.__revokedTokenJtis) {
    globalThis.__revokedTokenJtis = new Map<string, number>();
  }
  return globalThis.__revokedTokenJtis;
}

function pruneExpired(store: Map<string, number>, now: number) {
  for (const [jti, expiresAtMs] of store.entries()) {
    if (expiresAtMs <= now) {
      store.delete(jti);
    }
  }
}

export function revokeTokenJti(jti: string | undefined, expSeconds?: number) {
  if (!jti) return;
  const store = getStore();
  const now = Date.now();
  pruneExpired(store, now);
  const expiresAtMs = expSeconds ? expSeconds * 1000 : now + 7 * 24 * 60 * 60 * 1000;
  store.set(jti, expiresAtMs);
}

export function isTokenJtiRevoked(jti: string | undefined): boolean {
  if (!jti) return false;
  const store = getStore();
  const now = Date.now();
  const expiresAtMs = store.get(jti);
  if (!expiresAtMs) return false;
  if (expiresAtMs <= now) {
    store.delete(jti);
    return false;
  }
  return true;
}
