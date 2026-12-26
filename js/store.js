// Guarda tudo no próprio navegador (IndexedDB). Cada peça é um registro, por causa das fotos.
(function () {
  let db = null;
  const wait = (r) => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  async function open() {
    try {
      const r = indexedDB.open('armario-capsula', 1);
      r.onupgradeneeded = () => { r.result.createObjectStore('items', { keyPath: 'id' }); r.result.createObjectStore('meta'); };
      db = await wait(r);
      const tx = db.transaction(['items', 'meta']);
      const [items, meta] = await Promise.all([wait(tx.objectStore('items').getAll()), wait(tx.objectStore('meta').get('state'))]);
      return { ok: true, items, meta };
    } catch { db = null; return { ok: false, items: [], meta: null }; }
  }
  function write(stores, fn) {
    if (!db) return Promise.resolve();
    return new Promise((ok, no) => {
      const tx = db.transaction(stores, 'readwrite');
      tx.oncomplete = () => ok(); tx.onerror = tx.onabort = () => no(tx.error);
      fn(tx);
    });
  }
  window.Store = {
    open,
    putItem: (i) => write(['items'], (t) => t.objectStore('items').put(i)),
    delItem: (id) => write(['items'], (t) => t.objectStore('items').delete(id)),
    putMeta: (m) => write(['meta'], (t) => t.objectStore('meta').put(m, 'state')),
    replace: (items, m) => write(['items', 'meta'], (t) => {
      const s = t.objectStore('items'); s.clear(); items.forEach((i) => s.put(i)); t.objectStore('meta').put(m, 'state');
    }),
  };
})();
