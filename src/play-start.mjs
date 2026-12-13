// The game runs independently of the Lab. Only the new public site counts.
const slug = 'porch_pirate';
const paths = new Set(['/porch_pirate/', '/porch_pirate/index.html', '/porch_pirate/play.html']);
const keyPrefix = 'chameleonjp-lab:play-start:v1:';
const backupName = 'porch-pirate:play-start-fallback:v1';
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function makeBackup(env) {
  const ask = request => new Promise((resolve,reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  let opening;
  const open = () => opening ??= (async () => {
    const request = env.indexedDB.open(backupName,1);
    request.onupgradeneeded = () => request.result.createObjectStore('receipts',{keyPath:'id'});
    const db = await ask(request);
    db.onversionchange = () => { db.close(); opening = null; };
    return db;
  })().catch(error => { opening = null; throw error; });

  async function run(mode,action) {
    const tx = (await open()).transaction('receipts',mode);
    const committed = new Promise((resolve,reject) => {
      tx.oncomplete = resolve;
      tx.onabort = () => reject(tx.error ?? Error('start backup transaction aborted'));
    });
    const results = await Promise.all([committed,Promise.resolve().then(() => action(tx.objectStore('receipts')))]);
    return results[1];
  }
  return {
    list: () => run('readonly',store => ask(store.getAll())),
    save: row => run('readwrite',async store => {
      const old = await ask(store.get(row.id));
      if (old) return old.startedAt === row.startedAt;
      await ask(store.add(row)); return true;
    }),
    remove: row => run('readwrite',async store => {
      const old = await ask(store.get(row.id));
      if (old?.startedAt === row.startedAt) await ask(store.delete(row.id));
    })
  };
}

export function makeStartCounter(env, load, backup = makeBackup(env)) {
  const page = env.location;
  if (page?.origin !== 'https://chameleonjp.com' || !paths.has(page.pathname)) return () => {};
  let sender, loading, draining, attempt = 0, retryAt = null, retryDelay = 15000;
  let backupReadBroke = false, backupPending = false, rescan = false;
  const pending = new Map();
  const volatile = new Map();
  const saving = new Map();
  const now = () => (env.Date ?? Date).now();
  const valid = row => row && typeof row.id === 'string' && uuid.test(row.id) &&
    Number.isSafeInteger(row.startedAt) && row.startedAt >= 0;
  function planRetry() {
    if (retryAt !== null || !env.setTimeout) return;
    if (!pending.size && !volatile.size && !backupReadBroke && !backupPending) return;
    retryAt = env.setTimeout(() => {
      retryAt = null;
      retryDelay = Math.min(120000,retryDelay * 2);
      recover();
    },retryDelay);
  }
  function connect() {
    if (loading || sender) return;
    loading = Promise.resolve().then(() => load(attempt++)).then(module => {
      if (typeof module.recordPlayStart !== 'function') return;
      sender = module.recordPlayStart;
      retryDelay = 15000;
      for (const row of pending.values()) handoff(row);
    }).catch(() => {}).finally(() => { loading = null; void recoverBackup(); planRetry(); });
  }
  function saveBackup(row) {
    if (saving.has(row.id)) return saving.get(row.id);
    const save = Promise.resolve().then(() => backup.save(row)).then(ok => {
      if (ok === true && volatile.get(row.id) === row) {
        volatile.delete(row.id); backupPending = true;
      }
    }).catch(() => {}).finally(() => { saving.delete(row.id); planRetry(); });
    saving.set(row.id,save);
    return save;
  }
  function offer(row) {
    try {
      if (sender && sender(slug,row) === true) {
        // The Lab has acknowledged local ownership, not necessarily a server count.
        pending.delete(row.id);
        return true;
      }
    } catch { sender = null; }
    // Leave a standard receipt if the tab closes before the shared module loads.
    const key = keyPrefix + row.id;
    const raw = JSON.stringify({id:row.id,slug,time:row.startedAt,mode:'default'});
    try {
      if (env.localStorage.getItem(key) === null) env.localStorage.setItem(key,raw);
      if (env.localStorage.getItem(key) === raw) {
        pending.set(row.id,row);
        connect(); planRetry();
        return true;
      }
    } catch { /* Restoring this start must not depend on LocalStorage. */ }
    return false;
  }
  function handoff(row) {
    if (offer(row)) return;
    if (!volatile.has(row.id)) volatile.set(row.id,row);
    pending.delete(row.id);
    void saveBackup(row).then(recoverBackup);
    connect(); planRetry();
  }
  function recoverBackup() {
    if (draining) { rescan = true; return draining; }
    draining = (async () => {
      // Starts that made it to IndexedDB must go through the durable path.
      // A live tab may still have memory-only starts when both stores failed.
      // Retry the same identity without recursively scheduling another save.
      const unsaved = [...volatile.values()];
      await Promise.all(unsaved.map(saveBackup));
      for (const row of unsaved) {
        if (volatile.get(row.id) === row && offer(row)) volatile.delete(row.id);
      }
      let rows;
      try { rows = await backup.list(); backupReadBroke = false; }
      catch {
        // The indexedDB getter itself can throw in restricted contexts.
        // A visibility or online event still attempts a fresh recovery.
        try { backupReadBroke = !!env.indexedDB; } catch { backupReadBroke = false; }
        return;
      }
      const candidates = rows.filter(valid);
      backupPending = candidates.length > 0;
      if (typeof sender?.durable !== 'function') {
        if (backupPending) sender = null;
        return;
      }
      let anyFailed = false;
      for (const row of candidates) {
        const send = async () => {
          // Another tab may have completed this exact row while waiting for the lock.
          if (env.navigator?.locks && !(await backup.list()).some(
            current => current.id === row.id && current.startedAt === row.startedAt)) return;
          if (await sender.durable(slug,row) === true) await backup.remove(row);
          else anyFailed = true;
        };
        try {
          if (env.navigator?.locks) await env.navigator.locks.request(backupName + ':' + row.id,send);
          else await send();
        } catch { anyFailed = true; }
      }
      backupPending = anyFailed;
    })().finally(() => {
      draining = null;
      if (rescan) { rescan = false; void recoverBackup(); }
      else planRetry();
    });
    return draining;
  }
  function recover() {
    if (!sender) connect();
    else for (const row of pending.values()) handoff(row);
    void recoverBackup();
  }
  connect();
  env.addEventListener('online',recover);
  env.addEventListener('pageshow',recover);
  env.document?.addEventListener('visibilitychange',() => {
    if (env.document.visibilityState === 'visible') recover();
  });
  return () => {
    try {
      const row = {id:env.crypto.randomUUID(),startedAt:now()};
      if (valid(row)) handoff(row);
    } catch { /* Game remains playable. */ }
  };
}
export const countDayStart = makeStartCounter(globalThis,attempt =>
  import('/chameleonjp_lab/play-start.js' + (attempt ? '?porch-retry=' + attempt : '')));
