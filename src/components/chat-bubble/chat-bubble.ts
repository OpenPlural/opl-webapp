import { Component, inject, input } from '@angular/core';
import { Member } from '../../services/model/Member';
import { ChatMessage } from '../../services/model/Chat';
import { ProfilePicture } from '../profile-picture/profile-picture';
import { SettingsService } from '../../services/SettingsService';
import { TranslatePipe } from '@ngx-translate/core';
import { LocalStorageService } from '../../services/LocalStorageService';

@Component({
  selector: 'app-chat-bubble',
  imports: [ProfilePicture, TranslatePipe],
  templateUrl: './chat-bubble.html',
  styleUrl: './chat-bubble.css',
})
export class ChatBubble {
  private readonly localStorageService = inject(LocalStorageService);
  private readonly settingsService = inject(SettingsService);

  readonly message = input.required<ChatMessage>();
  readonly member = input.required<Member>();
  readonly fullDate = input<boolean>(false);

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
}
