import { accountIssue, isProvider, protocols, type Account } from "./platforms";

export type Profile = "blue" | "pink" | "online";
type RecordData = { key: CryptoKey; iv: Uint8Array; data: ArrayBuffer };

// Keep this opt-in store separate from solo settings. The non-exportable key belongs to
// this browser profile. Same-origin code can still use it, so this is for trusted devices.
async function store<T>(mode: IDBTransactionMode, operation: (table: IDBObjectStore) => IDBRequest<T>) {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("goalgazer-duels", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("profiles");
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction("profiles", mode);
      const request = operation(tx.objectStore("profiles"));
      tx.oncomplete = () => resolve(request.result);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

const encode = (value: string) => new TextEncoder().encode(value);

export async function saveProfile(slot: Profile, account: Account) {
  if (accountIssue(account)) throw Error("配置不完整");
  const key = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, [
    "encrypt",
    "decrypt",
  ]);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv, additionalData: encode(slot) },
    key,
    encode(JSON.stringify(account)),
  );
  await store("readwrite", (table) => table.put({ key, iv, data }, slot));
}

export async function loadProfile(slot: Profile): Promise<Account | null> {
  const record: RecordData | undefined = await store("readonly", (table) => table.get(slot));
  if (!record) return null;
  const data = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: record.iv, additionalData: encode(slot) },
    record.key,
    record.data,
  );
  const account = JSON.parse(new TextDecoder().decode(data));
  if (
    !account ||
    !isProvider(account.provider) ||
    !Object.hasOwn(protocols, account.customProtocol) ||
    typeof account.baseURL !== "string" ||
    typeof account.apiKey !== "string" ||
    typeof account.model !== "string" ||
    accountIssue(account)
  )
    throw Error("配置无法读取");
  return account;
}

export async function forgetProfile(slot: Profile) {
  await store("readwrite", (table) => table.delete(slot));
}
