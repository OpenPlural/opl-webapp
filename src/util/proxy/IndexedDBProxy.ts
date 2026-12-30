import { NativeService } from '../../services/NativeService';

export function getIndexedDB(
  nativeService: NativeService,
  name: string,
  version: number,
  upgrade: (database: IDBProxy, oldVersion: number) => void,
): Promise<IDBProxy> {
  if (nativeService.supportsNativeStorage()) {
    const proxy = new IDBProxy(nativeService, null);
    const oldVersion: number | null = nativeService.openDatabase(name, version);
    if (oldVersion !== null) {
      upgrade(proxy, oldVersion);
      nativeService.setDatabaseVersion(version);
    }
    return Promise.resolve(proxy);
  } else {
    return new Promise<IDBProxy>((resolve, reject) => {
      const req = window.indexedDB.open(name, version);
      req.onerror = (e) => {
        console.error('Error opening IndexedDB:', e);
        alert('Failed to open IndexedDB!');
        reject(e);
      };
      req.onblocked = () => {
        alert('Please close other tabs with Open Plural opened and refresh the page!');
        reject();
      };
      req.onupgradeneeded = (e) => {
        const db = req.result;
        const proxy = new IDBProxy(nativeService, db);
        upgrade(proxy, e.oldVersion);
      };
      req.onsuccess = () => {
        const db = req.result;
        const proxy = new IDBProxy(nativeService, db);
        resolve(proxy);
      };
    });
  }
}

export class IDBProxy {
  private readonly nativeService: NativeService;
  private readonly idb: IDBDatabase | null;

  constructor(nativeService: NativeService, idb: IDBDatabase | null) {
    this.nativeService = nativeService;
    this.idb = idb;
  }

  createObjectStore(storeName: string, options: { keyPath: string }) {
    if (this.idb) {
      this.idb.createObjectStore(storeName, options);
    } else {
      this.nativeService.createObjectStore(storeName, options.keyPath);
    }
  }

  getObjectStore(storeName: string, modeName: 'readonly' | 'readwrite'): IDBObjectStoreProxy {
    if (this.idb) {
      const transaction = this.idb.transaction(storeName, modeName);
      const objectStore = transaction.objectStore(storeName);
      return new IDBObjectStoreProxy(this.nativeService, storeName, objectStore);
    } else {
      return new IDBObjectStoreProxy(this.nativeService, storeName, null);
    }
  }
}

export class IDBObjectStoreProxy {
  private readonly nativeService: NativeService;
  private readonly name: string;
  private readonly objectStore: IDBObjectStore | null;

  constructor(nativeService: NativeService, name: string, objectStore: IDBObjectStore | null) {
    this.nativeService = nativeService;
    this.name = name;
    this.objectStore = objectStore;
  }

  delete(key: string): Promise<void> {
    if (this.objectStore) {
      return new Promise((resolve, reject) => {
        const req = this.objectStore!.delete(key);
        req.onerror = reject;
        req.onsuccess = () => resolve();
      });
    } else {
      this.nativeService.deleteObjectStoreValue(this.name, key);
      return Promise.resolve();
    }
  }

  put(value: any): Promise<void> {
    if (this.objectStore) {
      return new Promise((resolve, reject) => {
        const req = this.objectStore!.put(value);
        req.onerror = reject;
        req.onsuccess = () => resolve();
      });
    } else {
      this.nativeService.putObjectStoreValue(this.name, value);
      return Promise.resolve();
    }
  }

  get(key: string): Promise<any> {
    if (this.objectStore) {
      return new Promise((resolve, reject) => {
        const req = this.objectStore!.get(key);
        req.onerror = reject;
        req.onsuccess = (e) => {
          // @ts-ignore
          resolve(e.target.result);
        };
      });
    } else {
      const value: string | null = this.nativeService.getObjectStoreValue(this.name, key);
      if (value) {
        return Promise.resolve(JSON.parse(value));
      } else {
        return Promise.reject();
      }
    }
  }

  getAll(): Promise<any[]> {
    if (this.objectStore) {
      return new Promise((resolve, reject) => {
        const req = this.objectStore!.getAll();
        req.onerror = reject;
        req.onsuccess = (e) => {
          // @ts-ignore
          resolve(e.target.result);
        };
      });
    } else {
      const values: string[] = this.nativeService.getAllObjectStoreValues(this.name)!;
      return Promise.resolve(values.map((v) => JSON.parse(v)));
    }
  }

  clear(): Promise<void> {
    if (this.objectStore) {
      return new Promise((resolve, reject) => {
        const req = this.objectStore!.clear();
        req.onerror = reject;
        req.onsuccess = () => resolve();
      });
    } else {
      this.nativeService.clearObjectStoreValues(this.name);
      return Promise.resolve();
    }
  }
}
