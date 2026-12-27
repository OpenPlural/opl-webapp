import { UserInfo } from './User';
import { SessionId } from './Session';
import { UserBadge } from './Badge';

export interface AccountInfo {
  session: SessionId | null;
  createdAt: string;
  friendCode: string;
  user: UserInfo;
  badges: UserBadge[];
}
