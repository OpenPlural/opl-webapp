import { Folder } from '../services/model/Folder';
import { LocalStorageService } from '../services/LocalStorageService';
import { Member } from '../services/model/Member';
import { MemberBoardMessage } from '../services/model/MemberBoard';
import { MemberNote } from '../services/model/MemberNote';
import { FrontEntry } from '../services/model/Front';
import { CustomFieldDataValue } from '../services/model/Field';
import { PrivacyBucket } from '../services/model/Privacy';
import { PollAnswer } from '../services/model/Poll';
import { PhotoAlbum } from '../services/model/Gallery';
import { ChatMessage } from '../services/model/Chat';

export type TargetField = 'id' | 'remoteId';
type LocalRemoteIdPair = { id: bigint; remoteId: bigint | null };

export function translateFolder(localStorageService: LocalStorageService, additionalFolders: Folder[], folder: Folder, target: TargetField): Folder {
  translateFolders(localStorageService, additionalFolders, folder, ['parentId'], 'Folder', target);
  return folder;
}

export function translateMember(localStorageService: LocalStorageService, member: Member, target: TargetField): Member {
  const folders = localStorageService.folders();
  const source = getOpposite(target);
  return {
    ...member,
    folders: member.folders.map((folderId) => resolve(folders, folderId, "Member.folders", source)[target]!),
  };
}

export function translateMemberBoardMessage(localStorageService: LocalStorageService, message: MemberBoardMessage, target: TargetField): MemberBoardMessage {
  translateMembers(localStorageService, message, ['memberId', 'authorId'], 'MemberBoardMessage', target);
  return message;
}

export function translateMemberNote(localStorageService: LocalStorageService, note: MemberNote, target: TargetField): MemberNote {
  translateMembers(localStorageService, note, ['memberId'], 'MemberNote', target);
  return note;
}

export function translateFrontEntry(localStorageService: LocalStorageService, frontEntry: FrontEntry, target: TargetField): FrontEntry {
  translateMembers(localStorageService, frontEntry, ['member'], 'FrontEntry', target);
  return frontEntry;
}

export function translatePhotoAlbum(localStorageService: LocalStorageService, album: PhotoAlbum, target: TargetField): PhotoAlbum {
  translateMembers(localStorageService, album, ['memberId'], 'PhotoAlbum', target);
  return album;
}

export function translateChatMessage(localStorageService: LocalStorageService, chatMessage: ChatMessage, target: TargetField): ChatMessage {
  translateChats(localStorageService, chatMessage, ['chatId'], 'ChatMessage', target);
  translateMembers(localStorageService, chatMessage, ['memberId'], 'ChatMessage', target);
  return chatMessage;
}

export function translateCustomFieldDataValue(localStorageService: LocalStorageService, customFieldDataValue: CustomFieldDataValue, target: TargetField): CustomFieldDataValue {
  translateCustomFields(localStorageService, customFieldDataValue, ['fieldId'], 'CustomFieldDataValue', target);
  translateMembers(localStorageService, customFieldDataValue, ['memberId'], 'CustomFieldDataValue', target);
  return customFieldDataValue;
}

export function translatePollAnswer(localStorageService: LocalStorageService, pollAnswer: PollAnswer, target: TargetField): PollAnswer {
  translatePolls(localStorageService, pollAnswer, ['pollId'], 'PollAnswer', target);
  translateMembers(localStorageService, pollAnswer, ['memberId'], 'PollAnswer', target);
  return pollAnswer;
}

export function translatePrivacyBucket(localStorageService: LocalStorageService, privacyBucket: PrivacyBucket, target: TargetField): PrivacyBucket {
  const folders = localStorageService.folders();
  const members = localStorageService.members();
  const source = getOpposite(target);
  return {
    ...privacyBucket,
    folders: privacyBucket.folders.map((folderId) => resolve(folders, folderId, 'PrivacyBucket', source)[target]!),
    members: privacyBucket.members.map((memberId) => resolve(members, memberId, 'PrivacyBucket', source)[target]!),
  };
}

function translateFolders(localStorageService: LocalStorageService, additionalFolders: Folder[], obj: any, fieldNames: string[], objectName: string, target: TargetField) {
  translateFields([...localStorageService.folders(), ...additionalFolders], obj, fieldNames, objectName, target);
}

function translateMembers(localStorageService: LocalStorageService, obj: any, fieldNames: string[], objectName: string, target: TargetField) {
  translateFields(localStorageService.members(), obj, fieldNames, objectName, target);
}

function translateCustomFields(localStorageService: LocalStorageService, obj: any, fieldNames: string[], objectName: string, target: TargetField) {
  translateFields(localStorageService.customFields(), obj, fieldNames, objectName, target);
}

function translatePolls(localStorageService: LocalStorageService, obj: any, fieldNames: string[], objectName: string, target: TargetField) {
  translateFields(localStorageService.polls(), obj, fieldNames, objectName, target);
}

function translateChats(localStorageService: LocalStorageService, obj: any, fieldNames: string[], objectName: string, target: TargetField) {
  translateFields(localStorageService.chats(), obj, fieldNames, objectName, target);
}

function translateFields(array: LocalRemoteIdPair[], obj: any, fieldNames: string[], objectName: string, target: TargetField) {
  const source = getOpposite(target);
  for (const fieldName of fieldNames) {
    const id = obj[fieldName] as bigint | null;
    if (id) {
      const resolved = resolve(array, id, objectName + "." + fieldName, source)[target];
      if (resolved) {
        obj[fieldName] = resolved;
      } else {
        // usually this means the object doesn't have a remoteId yet
        const err = new Error('Resource object with empty ID found when translating ' + objectName + "." + fieldName + '. Tried to find id ' + id + ' by field ' + source);
        Object.defineProperty(err, 'ContinueSyncingAnyway', { value: true });
        throw err;
      }
    }
  }
}

function resolve<T extends LocalRemoteIdPair>(array: T[], id: bigint, objectName: string, fieldName: TargetField): T {
  const obj = array.find((item) => item[fieldName] === id);
  if (obj) {
    return obj;
  }
  throw new Error('Resource object not found when translating ' + objectName + '. Tried to find id ' + id + ' by field ' + fieldName);
}

function getOpposite(target: TargetField): TargetField {
  return target === 'id' ? 'remoteId' : 'id';
}
