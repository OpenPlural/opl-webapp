import { generateLocalId } from '../../util/IdGenerator';
import { Folder, FolderId } from './Folder';
import { truncateCurrentDate } from '../../util/DateTruncate';

export type MemberId = bigint;

export const MEMBER_DELETION_TYPE = 'member';

export interface Member {
  id: MemberId;
  remoteId: MemberId | null;
  pkId: string | null;
  sort: bigint;
  name: string;
  pronouns: string | null;
  avatar: string | null;
  description: string | null;
  color: bigint;
  archived: boolean;
  custom: boolean;
  privacyPreview: string | null;
  createdAt: string;
  updatedAt: string;
  folders: FolderId[];
}

export interface ExtendedMember {
  member: Member;
  folders: Folder[];
  hasGallery: boolean;
}

export function makeMember(name: string, custom: boolean, color: bigint): Member {
  const currentDate = truncateCurrentDate();
  return {
    id: generateLocalId(),
    remoteId: null,
    pkId: null,
    sort: 0n,
    name,
    pronouns: null,
    avatar: null,
    description: null,
    color,
    archived: false,
    custom,
    privacyPreview: null,
    createdAt: currentDate,
    updatedAt: currentDate,
    folders: []
  };
}
