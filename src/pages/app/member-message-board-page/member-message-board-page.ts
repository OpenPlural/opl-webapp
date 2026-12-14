import { Component, computed, inject, input, signal } from '@angular/core';
import { LocalStorageService } from '../../../services/LocalStorageService';
import { SyncService } from '../../../services/SyncService';
import { Member, MemberId } from '../../../services/model/Member';
import { TranslatePipe } from '@ngx-translate/core';
import { MemberSelector } from '../../../components/selector/member-selector/member-selector';
import { openDialog } from '../../../util/CommonFunctions';
import { MarkdownBox } from '../../../components/markdown-box/markdown-box';
import {
  makeMemberBoardMessage,
  MemberBoardMessageId,
} from '../../../services/model/MemberBoard';
import { ProfilePicture } from '../../../components/profile-picture/profile-picture';
import { IconButton } from '../../../components/icon-button/icon-button';
import { VerticalCenter } from '../../../components/vertical-center/vertical-center';
import { truncateCurrentDate } from '../../../util/DateTruncate';
import { SettingsService } from '../../../services/SettingsService';

@Component({
  selector: 'app-member-message-board-page',
  imports: [TranslatePipe, MemberSelector, MarkdownBox, ProfilePicture, IconButton, VerticalCenter],
  templateUrl: './member-message-board-page.html',
})
export class MemberMessageBoardPage {
  private readonly localStorageService = inject(LocalStorageService);
  private readonly settingsService = inject(SettingsService);
  private readonly syncService = inject(SyncService);

  readonly member = input.required<Member>();

  protected readonly selectMessageAuthor = signal(false);
  protected readonly selectedMessageAuthor = signal<MemberId | null>(null);
  protected readonly boardMessageText = signal<string>('');

  protected readonly board = computed(() => {
    const member = this.member();
    const members = this.localStorageService.members();
    let messages = this.localStorageService
      .memberBoardMessages()
      .map((msg) => {
        const author = members.find((m) => m.id === msg.authorId);
        return {
          ...msg,
          author,
        };
      })
      .filter((msg) => msg.memberId === member.id);
    messages = [...messages];
    return messages.sort((a, b) => {
      if (a.hasRead && !b.hasRead) return 1;
      if (!a.hasRead && b.hasRead) return -1;
      return Date.parse(a.sentAt) - Date.parse(b.sentAt);
    });
  });

  protected formatDate(date: string): string {
    return this.settingsService.formatDate(Date.parse(date), 'DateTime');
  }

  protected messageAuthorSelected(author: bigint[]) {
    this.selectMessageAuthor.set(false);
    this.selectedMessageAuthor.set(author[0]);

    openDialog('createBoardMessagePrompt');
  }

  protected async createBoardMessage(event: SubmitEvent) {
    const form = event.target as HTMLFormElement;
    let messageText = this.boardMessageText();
    if (!messageText) return;
    messageText = messageText.trim();
    if (messageText.length === 0 || messageText.length > 1000) return;

    const authorId = this.selectedMessageAuthor();
    if (!authorId) return;

    form.reset();
    this.boardMessageText.set('');

    const msg = makeMemberBoardMessage(this.member().id, authorId, messageText);
    await this.localStorageService.addMemberBoardMessage(msg);
    await this.syncService.fullSync();
  }

  protected async readBoardMessage(messageId: MemberBoardMessageId) {
    const message = this.localStorageService.memberBoardMessages().find((msg) => msg.id === messageId);
    if (!message) return;

    await this.localStorageService.updateMemberBoardMessage({
      ...message,
      hasRead: !message.hasRead,
      updatedAt: truncateCurrentDate(),
    });
    await this.syncService.fullSync();
  }

  protected async removeBoardMessage(messageId: MemberBoardMessageId, remoteId: MemberBoardMessageId | null) {
    await this.localStorageService.removeMemberBoardMessage(messageId, remoteId);
    await this.syncService.fullSync();
  }

  startCreatingBoardMessage() {
    this.selectMessageAuthor.set(true);
  }
}
