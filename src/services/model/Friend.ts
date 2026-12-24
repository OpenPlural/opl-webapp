import { UserInfo } from './User';

export interface Friend {
  user: UserInfo;
  sort: bigint;
  frontText: string;
}

export interface FriendRequest {
  code: string;
  name: string;
  system: boolean;
}

export interface FriendSettings {
  sort: bigint;
  permissionLevel: bigint;
  notifyMe: boolean;
  notifyWithTag: boolean;
}
