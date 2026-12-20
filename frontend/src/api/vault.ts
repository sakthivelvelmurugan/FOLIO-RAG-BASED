import { initial, type Config } from "./index";

export const slot = "folio.connection.v1";

// Store only a non-exportable CryptoKey in IndexedDB. Serialize creation across tabs.
async function deviceKey(
  action: "read" | "create" | "delete",
): Promise<CryptoKey | undefined> {
  const candidate =
    action === "create"
      ? await crypto.subtle.generateKey(
          { name: "AES-GCM", length: 256 },
          false,
          ["encrypt", "decrypt"],
        )
      : undefined;
  return new Promise((resolve, reject) => {
    const open = indexedDB.open("folio-vault", 1);
    open.onupgradeneeded = () => open.result.createObjectStore("keys");
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction("keys", "readwrite");
      const store = tx.objectStore("keys");
      let key: CryptoKey | undefined;
      tx.oncomplete = () => resolve(key);
      tx.onabort = () => reject(tx.error);
      if (action === "delete") store.delete(slot);
      else {
        const read = store.get(slot);
        read.onsuccess = () => {
          key = read.result ?? candidate;
          if (!read.result && candidate) store.put(candidate, slot);
        };
      }
      db.close();
    };
  });
}

export async function persist(c: Config) {
  if (!c.key) {
    if (localStorage.getItem(slot) !== null) {
      await deviceKey("delete");
      localStorage.removeItem(slot);
    }
    return;
  }
  const key = await deviceKey("create");
  if (!key) throw Error();
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const bytes = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    new TextEncoder().encode(JSON.stringify(c)),
  );
  localStorage.setItem(
    slot,
    JSON.stringify({
      iv: Array.from(iv),
      data: Array.from(new Uint8Array(bytes)),
    }),
  );
}

export async function restore(): Promise<Config> {
  const raw = localStorage.getItem(slot);
  if (!raw) return initial;
  const { iv, data } = JSON.parse(raw);
  const key = await deviceKey("read");
  if (!key) throw Error();
  const plain = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: new Uint8Array(iv) },
    key,
    new Uint8Array(data),
  );
  return JSON.parse(new TextDecoder().decode(plain));
}
