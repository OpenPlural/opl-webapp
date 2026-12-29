import {inject, Injectable, signal, WritableSignal} from '@angular/core';
import {UserInfo} from './model/User';
import {WebService} from './WebService';
import {AccountInfo} from './model/Auth';
import {fromJson, toJson} from '../util/FixedJson';
import { UserBadge } from './model/Badge';
import { ToastService } from './ToastService';
import { TranslateService } from '@ngx-translate/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NativeService } from './NativeService';
import { getLocalStorage, StorageProxy } from '../util/proxy/StorageProxy';

@Injectable({ providedIn: 'root' })
export class AccountService {
  private readonly _account: WritableSignal<AccountInfo | null> = signal(null);
  private readonly _virtualSessionToken: WritableSignal<string | null> = signal(null);
  private readonly _ready = signal(false);

  readonly account = this._account.asReadonly();
  readonly virtualSessionToken = this._virtualSessionToken.asReadonly();
  readonly ready = this._ready.asReadonly();

  private readonly translate = inject(TranslateService);
  private readonly nativeService = inject(NativeService);
  private readonly toastService = inject(ToastService);
  private readonly webService = inject(WebService);

  private readonly badgesChanged = toSignal<string>(this.translate.getStreamOnTranslationChange('badges.prompts.changed'), {
    initialValue: null,
  });

  private localStorage: StorageProxy;

  constructor() {
    this.localStorage = getLocalStorage(this.nativeService);

    const accountInfo = this.localStorage.getItem('account');
    if (accountInfo) {
      const account: AccountInfo = fromJson(accountInfo);
      if (!account.badges) {
        account.badges = [];
        this.localStorage.setItem('account', toJson(account));
      }
      this._account.set(account);
    }

    const virtualSessionToken = this.localStorage.getItem('virtualSessionToken');
    if (virtualSessionToken) {
      this._virtualSessionToken.set(virtualSessionToken);
    }

    this._ready.set(true);
  }

  async login(username: string, password: string): Promise<void> {
    const accountInfo = await this.webService.login(username, password);
    this.localStorage.setItem('account', toJson(accountInfo));
    this._account.set(accountInfo);
  }

  async initVirtualSession(token: string): Promise<void> {
    this._virtualSessionToken.set(token);
    try {
      const accountInfo = await this.webService.initVirtualSession();
      this.localStorage.setItem('account', toJson(accountInfo));
      this.localStorage.setItem('virtualSessionToken', token);
      this._account.set(accountInfo);
    } catch (e) {
      this._virtualSessionToken.set(null);
      throw e;
    }
  }

  logout() {
    this.localStorage.removeItem('account');
    this.localStorage.removeItem('virtualSessionToken');
    this._account.set(null);
    this._virtualSessionToken.set(null);
  }

  updateAccountFromSync(user: UserInfo, badges: UserBadge[], friendCode: string) {
    this._account.update((account) => {
      if (account) {
        if (badges.some((newBadge) => !account.badges.some((oldBadge) => oldBadge.id === newBadge.id)) ||
            account.badges.some((oldBadge) => !badges.some((newBadge) => newBadge.id === oldBadge.id))) {
          const message = this.badgesChanged();
          if (message) {
            this.toastService.sendToast(message, 'alert-info', true);
          }
        }
        return {
          ...account,
          user,
          badges,
          friendCode,
        };
      }
      return account;
    });

    const account = this._account();
    if (account) {
      this.localStorage.setItem('account', toJson(account));
    }
  }

  updateAccountLocally(user: UserInfo) {
    this._account.update((account) => {
      if (account) {
        return {
          ...account,
          user,
        };
      }
      return account;
    });

    const account = this._account();
    if (account) {
      this.localStorage.setItem('account', toJson(account));
    }
  }

  updateFriendCodeLocally(friendCode: string) {
    this._account.update((account) => {
      if (account) {
        return {
          ...account,
          friendCode,
        };
      }
      return account;
    });

    const account = this._account();
    if (account) {
      this.localStorage.setItem('account', toJson(account));
    }
  }

  updateBadgesLocally(badges: UserBadge[]) {
    this._account.update((account) => {
      if (account) {
        return {
          ...account,
          badges,
        };
      }
      return account;
    });

    const account = this._account();
    if (account) {
      this.localStorage.setItem('account', toJson(account));
    }
  }
}
