import { ExtendedUserInfo, UserId } from '../services/model/User';

let rememberedFriend: RememberedFriend = {
  friendId: null,
  userInfo: null,
};

export function rememberFriendUserInfo(userInfo: ExtendedUserInfo) {
  rememberedFriend = {
    friendId: userInfo.user.id,
    userInfo,
  };
}

export function getRememberedFriendUserInfo(friendId: UserId): ExtendedUserInfo | null {
  if (rememberedFriend.friendId === friendId) {
    return rememberedFriend.userInfo;
  }
  return null;
}

export function forgetRememberedFriendUserInfo() {
  rememberedFriend = {
    friendId: null,
    userInfo: null,
  };
}

interface RememberedFriend {
  friendId: UserId | null;
  userInfo: ExtendedUserInfo | null;
}
