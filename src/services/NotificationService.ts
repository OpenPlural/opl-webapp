import { inject, Injectable } from '@angular/core';
import { SettingsService } from './SettingsService';
import { NativeService } from './NativeService';

export type NotificationType = {
  tag: 'current-front' | undefined;
  kind: 'current-front' | 'unread-board-message';
  binding: 'notifyCurrentFront' | 'notifyBoardMessages';
  silent: boolean;
  renotify: boolean;
};

@Injectable({providedIn: 'root'})
export class NotificationService {
  private readonly nativeService = inject(NativeService);
  private readonly settingsService = inject(SettingsService);

  async sendNotification(title: string, body: string, options: NotificationType) {
    if (this.nativeService.isNativeApp()) {
      this.nativeService[options.binding](title, body);
      return;
    }

    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    if (!('serviceWorker' in navigator)) return;

    const swr = await navigator.serviceWorker.ready;
    await swr.showNotification(title, {
      body,
      lang: this.settingsService.settings().language,
      tag: options.tag,
      icon: '/icons/icon192.png',
      badge: '/icons/icon-transparent.png',
      data: {
        kind: options.kind
      },
      silent: options.silent,
      // @ts-ignore
      renotify: options.renotify,
    });
  }
}
