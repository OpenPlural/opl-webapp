import { AfterViewInit, Component, computed, inject, signal } from '@angular/core';
import { NavPageContainer } from '../../../components/container/nav-page-container/nav-page-container';
import { TranslatePipe } from '@ngx-translate/core';
import { appRoutes } from '../../../app/app.routes';
import {Settings, SettingsService} from '../../../services/SettingsService';
import { ToggleSetting } from '../../../components/toggle-setting/toggle-setting';
import { getLanguages } from '../../../app/app.config';
import {PushService} from '../../../services/PushService';
import {NativeService} from '../../../services/NativeService';
import {AccountService} from '../../../services/AccountService';
import { getLocalStorage, StorageProxy } from '../../../util/proxy/StorageProxy';
import { ColorInput } from '../../../components/color-input/color-input';
import { toColor, toColorInt } from '../../../util/ColorConvert';
import { VerticalCenter } from '../../../components/vertical-center/vertical-center';
import { LocalStorageService } from '../../../services/LocalStorageService';
import { SyncService } from '../../../services/SyncService';
import { PopupConfirm } from '../../../components/popup-confirm/popup-confirm';
import { openDialog } from '../../../util/CommonFunctions';

@Component({
  selector: 'app-options',
  imports: [NavPageContainer, TranslatePipe, ToggleSetting, ColorInput, VerticalCenter, PopupConfirm],
  templateUrl: './options.html',
})
export class Options implements AfterViewInit {
  private readonly accountService = inject(AccountService);
  private readonly localStorageService = inject(LocalStorageService);
  private readonly nativeService = inject(NativeService);
  private readonly pushService = inject(PushService);
  private readonly settingsService = inject(SettingsService);
  private readonly syncService = inject(SyncService);

  protected readonly selectedTheme = signal<string>('');
  protected readonly permissionStatus = signal<string>('default');
  protected readonly requestingNotificationPermissions = signal<boolean>(false);

  protected readonly syncing = computed(() => this.syncService.syncInProgress());
  protected readonly settings = computed(() => this.settingsService.settings());
  protected readonly isNative = computed(() => this.nativeService.isNativeApp());
  protected readonly appRoutes = computed(() => {
    const system = this.accountService.account()?.user.system;
    return appRoutes.filter((route) => {
      if (route.data && route.data['name']) {
        if (route.data['navigable']) {
          return true;
        }
        if (system && route.data['systemNavigable']) {
          return true;
        }
      }
      return false;
    });
  });

  private localStorage: StorageProxy;

  constructor() {
    this.localStorage = getLocalStorage(this.nativeService);
    const theme = this.localStorage.getItem('theme');
    this.selectedTheme.set(theme || 'dim');
  }

  ngAfterViewInit() {
    if (this.hasNotificationSupport()) {
      this.permissionStatus.set(this.checkNotificationPermissions());
    }
  }

  protected updateDefaultPage(event: Event) {
    const select = event.target as HTMLSelectElement;
    this.settingsService.changeStringSetting('defaultRoute', select.value);
  }

  protected updateLanguage(event: Event) {
    const select = event.target as HTMLSelectElement;
    this.settingsService.changeLanguage(select.value);
  }

  protected updateTheme(event: Event) {
    const select = event.target as HTMLSelectElement;
    this.localStorage.setItem('theme', select.value);
    document.body.setAttribute('data-theme', select.value);
  }

  protected updateDateFormat(event: Event) {
    const select = event.target as HTMLSelectElement;
    this.settingsService.changeStringSetting('dateFormat', select.value);
  }

  protected toggleSetting(name: keyof Settings, state: boolean) {
    this.settingsService.changeBooleanSetting(name, state);
  }

  protected changeColorSettings(name: keyof Settings, color: bigint) {
    this.settingsService.changeStringSetting(name, toColor(color));
  }

  protected isNativeApp() {
    return this.nativeService.isNativeApp();
  }

  protected hasNotificationSupport() {
    return this.isNativeApp() || 'Notification' in window;
  }

  protected checkNotificationPermissions(): string {
    if (this.isNativeApp()) {
      return this.nativeService.checkNotificationPermissions()!;
    } else if ('Notification' in window) {
      return Notification.permission;
    }
    return 'default';
  }

  protected async requestNotificationPermissions() {
    this.requestingNotificationPermissions.set(true);
    try {
      await this.pushService.requestPermissions();
    } finally {
      this.requestingNotificationPermissions.set(false);
      this.permissionStatus.set(this.checkNotificationPermissions());
    }
  }

  protected getThemeName(theme: string): string {
    if (theme === 'simplyplural-dark') {
      return 'Simply Plural (Dark)';
    } else if (theme === 'simplyplural-light') {
      return 'Simply Plural (Light)';
    }
    return theme.charAt(0).toUpperCase() + theme.slice(1);
  }

  protected async triggerSync() {
    this.localStorageService.markDirty();
    await this.syncService.fullSync();
  }

  protected async forceSync() {
    await this.localStorageService.clear();
    this.localStorageService.markDirty();
    await this.syncService.fullSync();
  }

  protected readonly getLanguages = getLanguages;
  protected readonly THEMES = THEMES;
  protected readonly toColorInt = toColorInt;
  protected readonly BigInt = BigInt;
  protected readonly openDialog = openDialog;
}

const THEMES = [
  'abyss', 'aqua', 'business', 'dark', 'dim', 'dracula', 'halloween', 'night', 'simplyplural-dark', 'sunset', 'synthwave',
  null,
  'corporate', 'emerald', 'fantasy', 'garden', 'retro', 'simplyplural-light'
];
