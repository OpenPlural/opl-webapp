import { MemberId } from './Member';
import { truncateCurrentDate } from '../../util/DateTruncate';
import { generateLocalId } from '../../util/IdGenerator';

export type ChatId = bigint;
export type ChatMessageId = bigint;

export const CHAT_DELETION_TYPE = 'chat';
export const CHAT_MESSAGE_DELETION_TYPE = 'chat-message';

export interface Chat {
  id: ChatId;
  remoteId: ChatId | null;
  sort: bigint;
  name: string;
  updatedAt: string;
}

export interface ChatMessage {
  id: ChatMessageId;
  remoteId: ChatMessageId | null;
  chatId: ChatId;
  memberId: MemberId;
  left: boolean;
  content: string;
  sentAt: string;
  editedAt: string | null;
  updatedAt: string;
}

export function makeChat(name: string): Chat {
  const currentDate = truncateCurrentDate();
  return {
    id: generateLocalId(),
    remoteId: null,
    sort: 0n,
    name,
    updatedAt: currentDate,
  };
}

export function makeChatMessage(chatId: ChatId, memberId: MemberId, left: boolean, content: string): ChatMessage {
  const currentDate = truncateCurrentDate();
  return {
    id: generateLocalId(),
    remoteId: null,
    chatId,
    memberId,
    left,
    content,
    sentAt: currentDate,
    editedAt: null,
    updatedAt: currentDate,
  };
}
