import { Component, inject, input } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { BadgeInfo } from '../../services/model/Badge';
import { ToastService } from '../../services/ToastService';

@Component({
  selector: 'app-badge',
  imports: [TranslatePipe],
  templateUrl: './badge.html',
})
export class Badge {
  private readonly toastService = inject(ToastService);

  readonly badge = input.required<BadgeInfo>();
  readonly clickable = input<boolean>(true);

  protected showBadgeInfo(description: string) {
    if (!this.clickable()) return;

    this.toastService.sendToast(description, 'alert-info');
  }
}
