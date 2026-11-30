import { Component, inject, input, output, signal } from '@angular/core';
import { Member } from '../../services/model/Member';
import { ChatMessage } from '../../services/model/Chat';
import { ProfilePicture } from '../profile-picture/profile-picture';
import { SettingsService } from '../../services/SettingsService';
import { TranslatePipe } from '@ngx-translate/core';
import { LocalStorageService } from '../../services/LocalStorageService';
import { IconButton } from '../icon-button/icon-button';
import { PopupConfirm } from '../popup-confirm/popup-confirm';
import { openDialog } from '../../util/CommonFunctions';

@Component({
  selector: 'app-chat-bubble',
  imports: [ProfilePicture, TranslatePipe, IconButton, PopupConfirm],
  templateUrl: './chat-bubble.html',
  styleUrl: './chat-bubble.css',
})
export class ChatBubble {
  private readonly localStorageService = inject(LocalStorageService);
  private readonly settingsService = inject(SettingsService);

  readonly message = input.required<ChatMessage>();
  readonly member = input.required<Member>();
  readonly fullDate = input<boolean>(false);
  readonly selected = input<boolean>(false);
  readonly clickMessageBody = output();

  protected readonly copied = signal<boolean>(false);

  protected formatDate(date: string, forceFull: boolean): string {
    if (forceFull || this.fullDate()) {
      return this.settingsService.formatDate(Date.parse(date), 'DateTime');
    } else {
      const dateObject = new Date(Date.parse(date));
      return this.settingsService.formatTimeFromValues(
        dateObject.getHours(),
        dateObject.getMinutes(),
      );
    }
  }

  protected async deleteMessage() {
    const message = this.message();
    if (!message) return;

    await this.localStorageService.removeChatMessage(message.id, message.remoteId);
  }

  protected async copyMessage() {
    const message = this.message();
    if (message && navigator.clipboard) {
      await navigator.clipboard.writeText(message.content);
      this.copied.set(true);
      setTimeout(() => {
        this.copied.set(false);
      }, 500);
    }
  }

  protected readonly openDialog = openDialog;
}
