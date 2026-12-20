import { Component, effect, inject, input, output, signal, viewChild } from '@angular/core';
import { PageContainer } from '../page-container/page-container';
import { Location, NgClass } from '@angular/common';
import { IconButton } from '../../icon-button/icon-button';
import { VerticalCenter } from '../../vertical-center/vertical-center';
import { ToggleIconButton } from '../../toggle-icon-button/toggle-icon-button';
import { RouteHistoryService } from '../../../services/RouteHistoryService';
import { Router } from '@angular/router';

@Component({
  selector: 'app-popup-page-container',
  imports: [PageContainer, IconButton, VerticalCenter, ToggleIconButton, NgClass],
  templateUrl: './popup-page-container.html',
})
export class PopupPageContainer {
  private readonly location = inject(Location);
  private readonly router = inject(Router);
  private readonly routeHistoryService = inject(RouteHistoryService);

  readonly title = input.required<string>();
  readonly footer = input<boolean>(false);
  readonly searchable = input<boolean>(false);
  readonly searchQuery = input<string | null>(null);
  readonly searchText = output<string | null>();
  readonly clickBackground = output();

  protected readonly searching = signal(false);
  private readonly container = viewChild.required(PageContainer);

  constructor() {
    effect(() => {
      const searchQuery = this.searchQuery();
      if (searchQuery) {
        this.searching.set(true);
      }
    });
  }

  protected toggleSearch() {
    this.searching.update((b) => {
      if (b) {
        this.searchText.emit(null);
      }
      return !b;
    });
  }

  protected goBack() {
    if (this.routeHistoryService.getPreviousUrl()) {
      this.location.back();
    } else {
      this.router.navigate(['app'], { replaceUrl: true });
    }
  }

  public scrollToBottom() {
    this.container().scrollToBottom();
  }
}
