// Local-only storage (IndexedDB). Nothing in this module talks to the network.
import { type CopyRecord, DEFAULT_SETTINGS, type NudgeRecord, type QueryRecord, type Settings } from "./types";

const DB = "sovereign";
const VERSION = 1;
export const TEXT_TTL_MS = 7 * 24 * 3600 * 1000;

function req<T>(r: IDBRequest<T>): Promise<T> {
  return new Promise((res, rej) => {
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}

function done(tx: IDBTransaction): Promise<void> {
  return new Promise((res, rej) => {
    tx.oncomplete = () => res();
    tx.onerror = () => rej(tx.error);
    tx.onabort = () => rej(tx.error);
  });
}

export class Store {
  private dbp: Promise<IDBDatabase> | null = null;
  constructor(private readonly idb: IDBFactory = indexedDB, private readonly name = DB) {}

  private db(): Promise<IDBDatabase> {
    if (!this.dbp) {
      this.dbp = new Promise((res, rej) => {
        const open = this.idb.open(this.name, VERSION);
        open.onupgradeneeded = () => {
          const db = open.result;
          for (const s of ["queries", "copies", "nudges"]) {
            const os = db.createObjectStore(s, { keyPath: "id", autoIncrement: true });
            os.createIndex("ts", "ts");
          }
          db.createObjectStore("kv");
        };
        open.onsuccess = () => res(open.result);
        open.onerror = () => rej(open.error);
      });
    }
    return this.dbp;
  }

  private async add<T>(store: string, rec: T): Promise<number> {
    const db = await this.db();
    const tx = db.transaction(store, "readwrite");
    const id = await req(tx.objectStore(store).add(rec as unknown as object));
    await done(tx);
    return id as number;
  }

  private async since<T>(store: string, ts: number): Promise<T[]> {
    const db = await this.db();
    const tx = db.transaction(store, "readonly");
    return (await req(tx.objectStore(store).index("ts").getAll(IDBKeyRange.lowerBound(ts)))) as T[];
  }

  addQuery(r: QueryRecord): Promise<number> {
    return this.add("queries", r);
  }
  addCopy(r: CopyRecord): Promise<number> {
    return this.add("copies", r);
  }
  addNudge(r: NudgeRecord): Promise<number> {
    return this.add("nudges", r);
  }
  queriesSince(ts = 0): Promise<QueryRecord[]> {
    return this.since("queries", ts);
  }
  copiesSince(ts = 0): Promise<CopyRecord[]> {
    return this.since("copies", ts);
  }
  nudgesSince(ts = 0): Promise<NudgeRecord[]> {
    return this.since("nudges", ts);
  }

  async update(store: "queries" | "copies" | "nudges", id: number, patch: Partial<QueryRecord & CopyRecord & NudgeRecord>): Promise<void> {
    const db = await this.db();
    const tx = db.transaction(store, "readwrite");
    const os = tx.objectStore(store);
    const cur = await req(os.get(id));
    if (cur) os.put({ ...cur, ...patch });
    await done(tx);
  }

  async settings(): Promise<Settings> {
    const db = await this.db();
    const tx = db.transaction("kv", "readonly");
    const s = (await req(tx.objectStore("kv").get("settings"))) as Partial<Settings> | undefined;
    return { ...DEFAULT_SETTINGS, ...(s ?? {}) };
  }

  async saveSettings(patch: Partial<Settings>): Promise<Settings> {
    const next = { ...(await this.settings()), ...patch };
    const db = await this.db();
    const tx = db.transaction("kv", "readwrite");
    tx.objectStore("kv").put(next, "settings");
    await done(tx);
    return next;
  }

  /** Remove stored prompt text older than the TTL (or all text if keepText was switched off). */
  async purgeText(now = Date.now(), all = false): Promise<number> {
    const db = await this.db();
    const tx = db.transaction("queries", "readwrite");
    const os = tx.objectStore("queries");
    const rows = (await req(os.getAll())) as QueryRecord[];
    let n = 0;
    for (const r of rows) {
      if (r.text !== undefined && (all || now - r.ts > TEXT_TTL_MS)) {
        delete r.text;
        os.put(r);
        n++;
      }
    }
    await done(tx);
    return n;
  }

  async deleteAll(): Promise<void> {
    const db = await this.db();
    const tx = db.transaction(["queries", "copies", "nudges", "kv"], "readwrite");
    for (const s of ["queries", "copies", "nudges", "kv"]) tx.objectStore(s).clear();
    await done(tx);
  }

  /** Full export for the user's own records. Never includes prompt text unless they kept it. */
  async exportAll(): Promise<object> {
    return {
      exportedAt: new Date().toISOString(),
      settings: await this.settings(),
      queries: await this.queriesSince(0),
      copies: await this.copiesSince(0),
      nudges: await this.nudgesSince(0),
    };
  }
}
