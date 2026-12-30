import { Component, computed, inject, input, OnInit, output, signal } from '@angular/core';
import { PageContainer } from '../page-container/page-container';
import { appRoutes } from '../../../app/app.routes';
import { TranslatePipe } from '@ngx-translate/core';
import { ActivatedRoute, Route, Router } from '@angular/router';
import { ToggleIconButton } from '../../toggle-icon-button/toggle-icon-button';
import { WebService } from '../../../services/WebService';
import { AccountService } from '../../../services/AccountService';
import { deleteLocalData } from '../../../util/LocalDataDeletion';
import { PopupConfirm } from '../../popup-confirm/popup-confirm';
import { openDialog } from '../../../util/CommonFunctions';
import { LocalStorageService } from '../../../services/LocalStorageService';
import {NgClass} from '@angular/common';
import {SettingsService} from '../../../services/SettingsService';
import { NativeService } from '../../../services/NativeService';

@Component({
  selector: 'app-nav-page-container',
  imports: [PageContainer, TranslatePipe, ToggleIconButton, PopupConfirm, NgClass],
  templateUrl: './nav-page-container.html',
})
export class NavPageContainer implements OnInit {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly accountService = inject(AccountService);
  private readonly localStorageService = inject(LocalStorageService);
  private readonly nativeService = inject(NativeService);
  private readonly settingsService = inject(SettingsService);
  private readonly webService = inject(WebService);

  protected readonly searching = signal(false);

  protected readonly useNavMenu = computed(() => this.forceNavMenu() || this.settingsService.settings().useNavMenu);
  protected readonly appRoutes = computed(() => {
    const system = this.accountService.account()?.user.system;
    return appRoutes.filter((route) => {
      if (route.data && (route.data['name'] || (route.data['friendName'] && route.data['contactName']))) {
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

  readonly footer = input<boolean>(false);
  readonly fab = input<boolean>(false);
  readonly scrollable = input<boolean>(true);
  readonly searchable = input<boolean>(false);
  readonly searchQuery = input<string | null>(null);
  readonly headerButtons = input<boolean>(false);
  readonly forceNavMenu = input<boolean>(false);
  readonly searchText = output<string | null>();
  readonly fabAction = output();

  ngOnInit() {
    const searchQuery= this.searchQuery();
    if (searchQuery) {
      this.searching.set(true);
    }
  }

  protected getCurrentRouteName(): string | null {
    const data = this.route.routeConfig?.data;
    if (!data) return null;

    const friendName = data['friendName'];
    const contactName = data['contactName'];
    if (friendName && contactName) {
      return this.settingsService.settings().renameFriendsToContacts ? contactName : friendName;
    }
    const titleName = data['titleName'];
    if (titleName) {
      return titleName;
    }
    return data['name'];
  }

  protected getRouteName(route: Route): string {
    const data = route.data!;

    const friendName = data['friendName'];
    const contactName = data['contactName'];
    if (friendName && contactName) {
      return this.settingsService.settings().renameFriendsToContacts ? contactName : friendName;
    }
    return data['name'];
  }

  protected gotoRoute(route: Route | null) {
    if (route === null || route.path === '') {
      this.router.navigate(['app']);
    } else {
      this.router.navigate(['app', route.path]);
    }
  }

  protected toggleSearch() {
    this.searching.update((b) => {
      if (b) {
        this.searchText.emit(null);
      }
      return !b;
    });
  }

  protected async logout() {
    if (!this.accountService.virtualSessionToken()) {
      await this.webService.invalidateCurrentSession();
    }
    this.accountService.logout();
    await deleteLocalData(this.accountService, this.localStorageService, this.nativeService, this.router);
  }

  protected readonly openDialog = openDialog;
}
