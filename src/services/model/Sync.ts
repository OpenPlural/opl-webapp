import { UserInfo } from './User';
import { Folder, FolderId } from './Folder';
import { Member, MemberId } from './Member';
import { MemberBoardMessage, MemberBoardMessageId } from './MemberBoard';
import { MemberNote, MemberNoteId } from './MemberNote';
import { FrontEntry, FrontEntryId } from './Front';
import { CustomField, CustomFieldDataId, CustomFieldDataValue, CustomFieldId } from './Field';
import { Poll, PollAnswer, PollAnswerId, PollId } from './Poll';
import { PhotoAlbum, PhotoAlbumId } from './Gallery';
import { Chat, ChatId, ChatMessage, ChatMessageId } from './Chat';
import { UserBadge } from './Badge';

export interface SyncRequest {
  time: string;
  known: SyncIds;
  deleted: SyncIds | undefined;
  updated: SyncUpdates | undefined;
  front: FrontEntry[];
}

export interface SyncResponse {
  time: string;
  user: UserInfo;
  badges: UserBadge[] | undefined;
  friendCode: string;
  delete: SyncIds | undefined;
  assign: SyncIds | undefined;
  update: SyncUpdates | undefined;
  assignFront: FrontEntryId[];
  front: FrontEntry[];
}

export interface SyncIds {
  folders: FolderId[];
  members: MemberId[];
  memberBoardMessages: MemberBoardMessageId[];
  memberNotes: MemberNoteId[];
  fields: CustomFieldId[];
  fieldValues: CustomFieldDataId[];
  polls: PollId[];
  pollAnswers: PollAnswerId[];
  photoAlbums: PhotoAlbumId[];
  chatChannels: ChatId[];
  chatMessages: ChatMessageId[];
}

export interface SyncUpdates {
  folders: Folder[];
  members: Member[];
  memberBoardMessages: MemberBoardMessage[];
  memberNotes: MemberNote[];
  fields: CustomField[];
  fieldValues: CustomFieldDataValue[];
  polls: Poll[];
  pollAnswers: PollAnswer[];
  photoAlbums: PhotoAlbum[];
  chatChannels: Chat[];
  chatMessages: ChatMessage[];
}

export interface FrontSyncRequest {
  front: FrontEntry[];
}

export interface FrontSyncResponse {
  assignFront: FrontEntryId[];
  front: FrontEntry[];
}
