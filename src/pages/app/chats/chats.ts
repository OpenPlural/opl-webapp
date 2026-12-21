import { Component, computed, inject, signal } from '@angular/core';
import { NavPageContainer } from '../../../components/container/nav-page-container/nav-page-container';
import { openDialog } from '../../../util/CommonFunctions';
import { LocalStorageService } from '../../../services/LocalStorageService';
import { compareCustomSort, compareDates } from '../../../util/CustomSort';
import { CdkDrag, CdkDragDrop, CdkDropList, moveItemInArray } from '@angular/cdk/drag-drop';
import { VerticalCenter } from '../../../components/vertical-center/vertical-center';
import { ToggleIconButton } from '../../../components/toggle-icon-button/toggle-icon-button';
import { truncateCurrentDate } from '../../../util/DateTruncate';
import { ErrorService } from '../../../services/ErrorService';
import { SyncService } from '../../../services/SyncService';
import { Router } from '@angular/router';
import { Chat, ChatId, makeChat } from '../../../services/model/Chat';
import { PopupInput } from '../../../components/popup-input/popup-input';
import { IconButton } from '../../../components/icon-button/icon-button';
import { PopupConfirm } from '../../../components/popup-confirm/popup-confirm';
import { TranslatePipe } from '@ngx-translate/core';

@Component({
  selector: 'app-chats',
  imports: [
    NavPageContainer,
    CdkDrag,
    CdkDropList,
    VerticalCenter,
    ToggleIconButton,
    PopupInput,
    IconButton,
    PopupConfirm,
    TranslatePipe,
  ],
  templateUrl: './chats.html',
})
export class Chats {
  private readonly router = inject(Router);
  private readonly errorService = inject(ErrorService);
  private readonly localStorageService = inject(LocalStorageService);
  private readonly syncService = inject(SyncService);

  protected readonly editing = signal<boolean>(false);
  protected readonly editingChat = signal<Chat | null>(null);

  protected readonly chats = computed(() => {
    const chats = [...this.localStorageService.chats()].sort(compareCustomSort);
    const chatMessages = [...this.localStorageService.chatMessages()];
    const members = [...this.localStorageService.members()];
    return chats.map((c) => {
      const lastMessage =
        chatMessages
          .filter((m) => m.chatId === c.id)
          .map((m) => {
            if (m.content.length > 100) {
              return {
                ...m,
                content: m.content.substring(0, 99) + '…',
              }
            }
            return m;
          })
          .sort((a, b) => compareDates(a.sentAt, b.sentAt))
          .pop() || null;
      const messageSender = lastMessage
        ? members.find((m) => m.id === lastMessage.memberId) || null
        : null;
      return {
        ...c,
        lastMessage,
        messageSender,
      };
    });
  });

  protected toggleEditMode() {
    this.editing.update((b) => !b);
  }

  protected gotoChat(id: ChatId) {
    if (this.editing()) {
      return;
    }
    this.router.navigate(['app', 'chat', id]);
  }

  protected async createChat(name: string) {
    if (name.length === 0) {
      return;
    }
    const chat = makeChat(name);
    await this.localStorageService.addChat(chat);
    this.syncService.fullSync();
    this.router.navigate(['app', 'chat', chat.id]);
  }

  protected async renameChat(name: string) {
    if (name.length === 0) {
      return;
    }
    const chat = this.editingChat();
    if (!chat) return;
    this.editingChat.set(null);

    await this.localStorageService.updateChat({
      ...chat,
      name,
    });
    try {
      await this.syncService.fullSync();
    } catch (e) {
      this.errorService.logError(e);
    }
  }

  protected async deleteChat() {
    const chat = this.editingChat();
    if (!chat) return;
    this.editingChat.set(null);
    await this.localStorageService.removeChat(chat.id, chat.remoteId);
    try {
      await this.syncService.fullSync();
    } catch (e) {
      this.errorService.logError(e);
    }
  }

  protected async reorderChats(event: CdkDragDrop<any, any>) {
    const chats = this.chats();
    if (!chats) return;

    const now = truncateCurrentDate();
    const updatedChats = [...chats];
    moveItemInArray(updatedChats, event.previousIndex, event.currentIndex);
    for (let i = 0; i < updatedChats.length; i++) {
      const chat = Object.assign({}, updatedChats[i]);
      chat.sort = BigInt(i + 1);
      chat.updatedAt = now;
      await this.localStorageService.updateChat(chat);
    }
    try {
      await this.syncService.fullSync();
    } catch (e) {
      this.errorService.logError(e);
    }
  }

  protected readonly openDialog = openDialog;
}
