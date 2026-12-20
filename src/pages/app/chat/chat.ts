import { afterEveryRender, AfterViewInit, Component, computed, inject, signal, viewChild } from '@angular/core';
import { PopupPageContainer } from '../../../components/container/popup-page-container/popup-page-container';
import { ActivatedRoute } from '@angular/router';
import { LocalStorageService } from '../../../services/LocalStorageService';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import { Misrouted } from '../../../components/misrouted/misrouted';
import { ChatBubble } from '../../../components/chat-bubble/chat-bubble';
import { IconButton } from '../../../components/icon-button/icon-button';
import { ChatMessage, ChatMessageId, makeChatMessage } from '../../../services/model/Chat';
import { MemberId } from '../../../services/model/Member';
import { ProfilePicture } from '../../../components/profile-picture/profile-picture';
import { MemberSelector } from '../../../components/selector/member-selector/member-selector';
import { TranslatePipe } from '@ngx-translate/core';
import { WebService } from '../../../services/WebService';

@Component({
  selector: 'app-chat',
  imports: [
    PopupPageContainer,
    Misrouted,
    ChatBubble,
    IconButton,
    ProfilePicture,
    MemberSelector,
    TranslatePipe,
  ],
  templateUrl: './chat.html',
})
export class Chat implements AfterViewInit {
  private readonly route = inject(ActivatedRoute);
  private readonly localStorageService = inject(LocalStorageService);
  private readonly webService = inject(WebService);

  private readonly container = viewChild.required(PopupPageContainer);

  readonly id = toSignal(
    this.route.paramMap.pipe(
      map((params) => {
        const id = params.get('id');
        return id ? BigInt(id) : null;
      }),
    ),
    { initialValue: null },
  );
  protected readonly selectedMessage = signal<ChatMessageId>(0n);
  protected readonly loadingOlderMessages = signal(false);
  protected readonly canLoadOlderMessages = signal(false);
  protected readonly olderMessages = signal<ChatMessage[]>([]);
  protected readonly chat = computed(() => {
    const id = this.id();
    return this.localStorageService.chats().find((c) => c.id === id);
  });
  protected readonly messages = computed(() => {
    const id = this.id();
    const members = this.localStorageService.members();
    const olderMessages = this.olderMessages()
      .map((m) => {
        const member = members.find((mem) => mem.remoteId === m.memberId);
        return {
          ...m,
          member,
        };
      });
    let messages = this.localStorageService
      .chatMessages()
      .filter((m) => m.chatId === id)
      .map((m) => {
        const member = members.find((mem) => mem.id === m.memberId);
        return {
          ...m,
          member,
        };
      });
    messages = [...olderMessages, ...messages];
    return messages.sort((a, b) => Date.parse(a.sentAt) - Date.parse(b.sentAt));
  });

  readonly changingMember = signal<boolean>(false);
  readonly selectedMemberId = signal<MemberId | null>(null);
  readonly selectedMember = computed(() => {
    const id = this.selectedMemberId();
    if (!id) return null;

    return this.localStorageService.members().find((m) => m.id === id) || null;
  });

  constructor() {
    let lastKnownMessage = 0n;
    afterEveryRender({
      mixedReadWrite: () => {
        const messages = this.messages();
        if (messages.length > 0) {
          const newestMessage = messages[messages.length - 1].id;
          if (newestMessage !== lastKnownMessage) {
            lastKnownMessage = newestMessage;
            this.scrollToBottom();
          }
        }
      },
    });
  }

  ngAfterViewInit() {
    this.scrollToBottom();
    this.canLoadOlderMessages.set(true);
  }

  private scrollToBottom() {
    this.container().scrollToBottom();
  }

  protected selectMember(members: MemberId[]) {
    this.changingMember.set(false);
    this.selectedMemberId.set(members[0]);
  }

  protected shouldRenderFullDate(idx: number): boolean {
    if (idx === 0) return true;

    const messages = this.messages();
    if (messages.length <= 1) return true;

    const currentMessage = messages[idx];
    const currentDate = new Date(Date.parse(currentMessage.sentAt));

    const previousMessage = messages[idx - 1];
    const previousDate = new Date(Date.parse(previousMessage.sentAt));

    return currentDate.toDateString() !== previousDate.toDateString();
  }

  protected async onChatMessage(event: SubmitEvent) {
    event.preventDefault();

    const form = event.target as HTMLFormElement;
    const formData = new FormData(form);
    let message = formData.get('message')?.toString().trim();
    if (!message) return;
    message = message.trim();
    if (message.length === 0 || message.length > 1000) return;

    const memberId = this.selectedMemberId();
    if (!memberId) return;

    form.reset();

    const messages = this.messages();
    let left = false;
    if (messages.length > 0) {
      const lastMessage = messages[messages.length - 1];
      if (lastMessage.memberId === memberId) {
        left = lastMessage.left;
      } else {
        left = !lastMessage.left;
      }
    }

    const msg = makeChatMessage(this.id()!, memberId, left, message);
    await this.localStorageService.addChatMessage(msg);
  }

  protected async loadOlderMessages() {
    if (!this.canLoadOlderMessages() || this.loadingOlderMessages() || this.messages().length === 0) return;
    try {
      this.loadingOlderMessages.set(true);
      const olderMessages = await this.webService.loadOlderChatMessages(this.id()!, this.messages()[0].id, 100);
      if (olderMessages.length === 0) {
        this.canLoadOlderMessages.set(false);
      } else {
        this.olderMessages.update((msgs) => [...olderMessages, ...msgs]);
      }
    } finally {
      this.loadingOlderMessages.set(false);
    }
  }

  protected readonly BigInt = BigInt;
}
