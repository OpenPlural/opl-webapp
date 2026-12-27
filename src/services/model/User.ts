import { Folder } from './Folder';
import { Member, MemberId } from './Member';
import { FrontEntry } from './Front';
import { BadgeId } from './Badge';

export type UserId = bigint;

export interface UserInfo {
  id: UserId;
  name: string;
  email: string | null;
  avatar: string | null;
  description: string | null;
  color: bigint;
  system: boolean;
}

export interface ExtendedUserInfo {
  user: UserInfo;
  badges: BadgeId[] | undefined;
  folders: Folder[] | undefined;
  members: Member[] | undefined;
  front: FrontEntry[] | undefined;
  galleries: MemberId[] | undefined;
}
