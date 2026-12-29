import { NativeService } from '../../services/NativeService';

export function getLocalStorage(nativeService: NativeService): StorageProxy {
  return new StorageProxy(nativeService);
}

export class StorageProxy {
  private readonly nativeService: NativeService;

  constructor(nativeService: NativeService) {
    this.nativeService = nativeService;
  }

  getItem(key: string): string | null {
    if (this.nativeService.supportsNativeStorage()) {
      return this.nativeService.getStorageItem(key);
    } else {
      return localStorage.getItem(key);
    }
  }

  setItem(key: string, value: string) {
    if (this.nativeService.supportsNativeStorage()) {
      this.nativeService.setStorageItem(key, value);
    } else {
      localStorage.setItem(key, value);
    }
  }

  removeItem(key: string) {
    if (this.nativeService.supportsNativeStorage()) {
      this.nativeService.removeStorageItem(key);
    } else {
      localStorage.removeItem(key);
    }
  }

  clear() {
    if (this.nativeService.supportsNativeStorage()) {
      this.nativeService.clearStorageItems();
    } else {
      localStorage.clear();
    }
  }
}
