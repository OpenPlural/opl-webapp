import { MemberId } from './Member';
import { truncateCurrentDate } from '../../util/DateTruncate';
import { generateLocalId } from '../../util/IdGenerator';

export type MemberBoardMessageId = bigint;

export const MEMBER_BOARD_DELETION_TYPE = 'member-board-message';

export interface MemberBoardMessage {
  id: MemberBoardMessageId;
  remoteId: MemberBoardMessageId | null;
  memberId: MemberId;
  authorId: MemberId;
  text: string;
  hasRead: boolean;
  sentAt: string;
  updatedAt: string;
}

export function makeMemberBoardMessage(memberId: MemberId, authorId: MemberId, text: string): MemberBoardMessage {
  const currentDate = truncateCurrentDate();
  return {
    id: generateLocalId(),
    remoteId: null,
    memberId,
    authorId,
    text,
    hasRead: false,
    sentAt: currentDate,
    updatedAt: currentDate,
  };
}
