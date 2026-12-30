import { Injectable } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class NativeService {
  isNativeApp(): boolean {
    return 'OpenPluralApp' in window;
  }

  requestNotificationPermissions(): Promise<void | undefined> {
    return this.ifNativeAsync(async (native) => {
      const code: number = native.requestNotificationPermissions();
      if (code === -1) {
        return;
      }
      while (true) {
        await this.pollWait();
        if (native.isNotificationPermissionsRequestCompleted(code)) {
          return;
        }
      }
    });
  }

  checkNotificationPermissions(): string | undefined {
    return this.ifNative((native) => native.checkNotificationPermissions());
  }

  subscribeToNotifications(): Promise<string | null | undefined> {
    return this.ifNativeAsync(async (native) => {
      if (!native.subscribeToNotifications()) {
        return null;
      }
      while (true) {
        await this.pollWait();
        const id = native.getNotificationSubscriptionId();
        if (id) {
          return id as string;
        }
      }
    });
  }

  notifyCurrentFront(title: string, fronters: string) {
    this.ifNative((native) => native.notifyCurrentFront(title, fronters));
  }

  notifyBoardMessages(title: string, message: string) {
    this.ifNative((native) => native.notifyBoardMessages(title, message));
  }

  getAppVersion(): string | undefined {
    return this.ifNative((native) => native.getAppVersion());
  }

  supportsNativeStorage(): boolean {
    return this.ifNative((native) => native.hasBindingsFeature('storage')) || false;
  }

  openDatabase(name: string, version: number): number | null {
    return this.ifNative((native) => native.openDatabase(name, version)) || null;
  }

  setDatabaseVersion(version: number): void {
    this.ifNative((native) => native.setDatabaseVersion(version));
  }

  createObjectStore(storeName: string, keyPath: string): void {
    this.ifNative((native) => native.createObjectStore(storeName, keyPath));
  }

  deleteObjectStoreValue(storeName: string, key: string): void {
    this.ifNative((native) => native.deleteObjectStoreValue(storeName, key));
  }

  putObjectStoreValue(storeName: string, value: any): void {
    this.ifNative((native) => native.putObjectStoreValue(storeName, value));
  }

  getObjectStoreValue(storeName: string, key: string): string | null {
    return this.ifNative((native) => native.getObjectStoreValue(storeName, key)) || null;
  }

  getAllObjectStoreValues(storeName: string): string[] | undefined {
    return this.ifNative((native) => native.getAllObjectStoreValues(storeName));
  }

  clearObjectStoreValues(storeName: string): void {
    this.ifNative((native) => native.clearObjectStoreValues(storeName));
  }

  getStorageItem(key: string): string | null {
    return this.ifNative((native) => native.getStorageItem(key)) || null;
  }

  setStorageItem(key: string, value: string): void {
    this.ifNative((native) => native.setStorageItem(key, value));
  }

  removeStorageItem(key: string): void {
    this.ifNative((native) => native.removeStorageItem(key));
  }

  clearStorageItems(): void {
    this.ifNative((native) => native.clearStorageItems());
  }

  private ifNative<T>(callback: (native: any) => T): T | undefined {
    if (this.isNativeApp()) {
      return callback((window as any).OpenPluralApp);
    } else {
      return undefined;
    }
  }

  private ifNativeAsync<T>(callback: (native: any) => Promise<T>): Promise<T | undefined> {
    if (this.isNativeApp()) {
      return callback((window as any).OpenPluralApp);
    } else {
      return Promise.resolve(undefined);
    }
  }

  private pollWait(): Promise<void> {
    return new Promise<void>((resolve) => {
      setTimeout(resolve, 100);
    });
  }
}
