import { Component, computed, inject, input, output } from '@angular/core';
import { ListItem } from '../list-item/list-item';
import { Member } from '../../../services/model/Member';
import { ProfilePicture } from '../../profile-picture/profile-picture';
import { LocalStorageService } from '../../../services/LocalStorageService';
import { toColor } from '../../../util/ColorConvert';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { VerticalCenter } from '../../vertical-center/vertical-center';
import { makeFrontEntry } from '../../../services/model/Front';
import { SyncService } from '../../../services/SyncService';
import { truncateCurrentDate } from '../../../util/DateTruncate';
import {CurrentFrontNotifyService} from '../../../services/CurrentFrontNotifyService';
import { NotificationService } from '../../../services/NotificationService';
import { toSignal } from '@angular/core/rxjs-interop';
import { firstValueFrom } from 'rxjs';
import { PrivacyPreview } from '../../privacy-preview/privacy-preview';
import { SettingsService } from '../../../services/SettingsService';

@Component({
  selector: 'app-member-list-item',
  imports: [ListItem, ProfilePicture, TranslatePipe, VerticalCenter, PrivacyPreview],
  templateUrl: './member-list-item.html',
})
export class MemberListItem {
  private readonly translate = inject(TranslateService);
  private readonly currentFrontNotifyService = inject(CurrentFrontNotifyService);
  private readonly localStorageService = inject(LocalStorageService);
  private readonly notificationService = inject(NotificationService);
  private readonly settingsService = inject(SettingsService);
  private readonly syncService = inject(SyncService);

  private readonly messageBoardNotificationTitle = toSignal<string>(
    this.translate.getStreamOnTranslationChange('members.labels.messageBoard.unreadMessages.title'),
    {
      initialValue: null,
    },
  );

  readonly member = input.required<Member>();
  readonly editable = input.required<boolean>();
  readonly overrideSubtext = input<string>();
  readonly privacyPreview = input<boolean>(false);
  readonly inactive = input<boolean>(false);
  readonly selectable = input<boolean>(false);
  readonly selected = input<boolean>(false);
  readonly selectionStatus = output<boolean>();
  readonly action = output();

  protected readonly cssColor = computed(() => toColor(this.member().color));
  protected readonly bigMemberBoxCss = computed(() => this.settingsService.settings().bigMemberBox ? 'py-1.5' : '');
  protected readonly fronting = computed(() => {
    const memberId = this.member().id;
    return this.localStorageService.ongoingFront().find((entry) => entry.member === memberId);
  });

  protected async toggleFronting() {
    let frontEntry = this.fronting();
    if (frontEntry) {
      const currentDate = truncateCurrentDate();
      await this.localStorageService.updateFrontEntry({
        ...frontEntry,
        endedAt: currentDate,
        updatedAt: currentDate
      })
    } else {
      const member = this.member();
      await this.localStorageService.addFrontEntry(makeFrontEntry(member.id));

      const unreadMessages = this.localStorageService.memberBoardMessages()
        .filter((msg) => msg.memberId === member.id && !msg.hasRead)
        .length;
      if (unreadMessages > 0) {
        firstValueFrom(this.translate.get("members.labels.messageBoard.unreadMessages.text", {
          memberName: member.name,
          count: unreadMessages,
        })).then((text) => {
          this.notificationService.sendNotification(this.messageBoardNotificationTitle()!, text, {
            tag: undefined,
            kind: 'unread-board-message',
            binding: 'notifyBoardMessages',
            silent: false,
            renotify: false,
          });
        });
      }
    }
    this.currentFrontNotifyService.triggerNotificationUpdate();
    this.syncService.frontSync();
  }
}
