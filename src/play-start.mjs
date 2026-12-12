// The game runs independently of the Lab. Only the new public site counts.
const slug = 'porch_pirate';
const paths = new Set(['/porch_pirate/', '/porch_pirate/index.html', '/porch_pirate/play.html']);
export function makeStartCounter(env, load) {
  const page = env.location;
  if (page?.origin !== 'https://chameleonjp.com' || !paths.has(page.pathname)) return () => {};
  let sender, loading;
  const pending = new Map();
  function connect() {
    if (loading || sender) return;
    loading = Promise.resolve().then(load).then(module => {
      if (typeof module.recordPlayStart !== 'function') return;
      sender = module.recordPlayStart;
      for (const [id,startedAt] of pending) handoff(id,startedAt);
    }).catch(() => {}).finally(() => { loading = null; });
  }
  function handoff(id,startedAt) {
    try {
      if (sender && sender(slug,{id,startedAt}) === true) {
        // The Lab has acknowledged local ownership of this start.
        pending.delete(id);
        return;
      }
    } catch { sender = null; }
    // Leave a standard receipt if the tab closes before the shared module loads.
    try {
      const key = 'chameleonjp-lab:play-start:v1:' + id;
      if (env.localStorage.getItem(key) === null) {
        env.localStorage.setItem(key,JSON.stringify({id,slug,time:startedAt,mode:'default'}));
      }
    } catch { /* An unavailable store must never block play. */ }
    pending.set(id,startedAt);
    connect();
  }
  connect();
  // A negative acknowledgement can also occur with the module loaded.
  // Keep the original ID and timestamp, even if storage was unavailable.
  function recover() {
    if (!sender) { connect(); return; }
    for (const [id,startedAt] of pending) handoff(id,startedAt);
  }
  env.addEventListener('online',recover);
  env.addEventListener('pageshow',recover);
  return () => {
    try { handoff(env.crypto.randomUUID(), Date.now()); } catch { /* Game remains playable. */ }
  };
}
export const countDayStart = makeStartCounter(globalThis, () => import('/chameleonjp_lab/play-start.js'));
