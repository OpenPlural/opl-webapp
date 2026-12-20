import { MemberId } from './Member';
import { truncateCurrentDate } from '../../util/DateTruncate';
import { generateLocalId } from '../../util/IdGenerator';

export type MemberNoteId = bigint;

export const MEMBER_NOTE_DELETION_TYPE = 'member-note';

export interface MemberNote {
  id: MemberNoteId;
  remoteId: MemberNoteId | null;
  memberId: MemberId;
  sort: bigint;
  text: string;
  updatedAt: string;
}

export function makeMemberNote(memberId: MemberId, sort: bigint, text: string): MemberNote {
  const currentDate = truncateCurrentDate();
  return {
    id: generateLocalId(),
    remoteId: null,
    memberId,
    sort,
    text,
    updatedAt: currentDate,
  };
}
