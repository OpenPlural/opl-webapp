import { computed, inject, Injectable, isDevMode, NgZone, signal, WritableSignal } from '@angular/core';
import { Folder, FOLDER_DELETION_TYPE, FolderId } from './model/Folder';
import { Member, MEMBER_DELETION_TYPE, MemberId } from './model/Member';
import {
  MEMBER_BOARD_DELETION_TYPE,
  MemberBoardMessage,
  MemberBoardMessageId,
} from './model/MemberBoard';
import { MEMBER_NOTE_DELETION_TYPE, MemberNote, MemberNoteId } from './model/MemberNote';
import { FrontEntry, FrontEntryId } from './model/Front';
import {
  CUSTOM_FIELD_DATA_DELETION_TYPE,
  CUSTOM_FIELD_DELETION_TYPE,
  CustomField,
  CustomFieldDataId,
  CustomFieldDataValue,
  CustomFieldId,
} from './model/Field';
import { hookOnDataDeletion } from '../util/LocalDataDeletion';
import { Deletion } from './model/Deletion';
import { generateLocalId } from '../util/IdGenerator';
import {
  Poll,
  POLL_ANSWER_DELETION_TYPE,
  POLL_DELETION_TYPE,
  PollAnswer,
  PollId,
} from './model/Poll';
import { PHOTO_ALBUM_DELETION_TYPE, PhotoAlbum, PhotoAlbumId } from './model/Gallery';
import {
  Chat,
  CHAT_DELETION_TYPE,
  CHAT_MESSAGE_DELETION_TYPE,
  ChatId,
  ChatMessage,
} from './model/Chat';
import { truncateCurrentDate } from '../util/DateTruncate';

const WARN_NON_PERSISTENT = !isDevMode();
const IDB_VERSION = 6;
const IDB_NAME = "OpenPlural";
const IDB_FOLDERS = "folders";
const IDB_MEMBERS = "members";
const IDB_MEMBER_BOARD_MESSAGES = "memberBoardMessages";
const IDB_MEMBER_NOTES = "memberNotes";
const IDB_FRONT = "front";
const IDB_CUSTOM_FIELDS = "customFields";
const IDB_CUSTOM_FIELD_VALUES = "customFieldValues";
const IDB_POLLS = "polls";
const IDB_POLL_ANSWERS = "pollAnswers";
const IDB_PHOTO_ALBUMS = "photoAlbums";
const IDB_CHATS = "chats";
const IDB_CHAT_MESSAGES = "chatMessages";
const IDB_METADATA = "metadata";
const IDB_DELETIONS = "deletions";

@Injectable({ providedIn: 'root' })
export class LocalStorageService {
  private readonly ngZone = inject(NgZone);

  private idb: IDBDatabase | undefined;
  private lastSyncTime = 0;

  private readonly _ready = signal(false);
  private readonly _dirty = signal(true);

  private readonly _folders: WritableSignal<Folder[]> = signal([]);
  private readonly _members: WritableSignal<Member[]> = signal([]);
  private readonly _memberBoardMessages: WritableSignal<MemberBoardMessage[]> = signal([]);
  private readonly _memberNotes: WritableSignal<MemberNote[]> = signal([]);
  private readonly _front: WritableSignal<FrontEntry[]> = signal([]); // This only contains entries that are not synced yet or are still ongoing
  private readonly _customFields: WritableSignal<CustomField[]> = signal([]);
  private readonly _customFieldValues: WritableSignal<CustomFieldDataValue[]> = signal([]);
  private readonly _polls: WritableSignal<Poll[]> = signal([]);
  private readonly _pollAnswers: WritableSignal<PollAnswer[]> = signal([]);
  private readonly _photoAlbums: WritableSignal<PhotoAlbum[]> = signal([]);
  private readonly _chats: WritableSignal<Chat[]> = signal([]);
  private readonly _chatMessages: WritableSignal<ChatMessage[]> = signal([]);
  private readonly _deletions: WritableSignal<Deletion[]> = signal([]);

  readonly folders = this._folders.asReadonly();
  readonly members = this._members.asReadonly();
  readonly memberBoardMessages = this._memberBoardMessages.asReadonly();
  readonly memberNotes = this._memberNotes.asReadonly();
  readonly front = this._front.asReadonly();
  readonly ongoingFront = computed(() => this.front().filter((entry) => !entry.endedAt));
  readonly customFields = this._customFields.asReadonly();
  readonly customFieldValues = this._customFieldValues.asReadonly();
  readonly polls = this._polls.asReadonly();
  readonly pollAnswers = this._pollAnswers.asReadonly();
  readonly photoAlbums = this._photoAlbums.asReadonly();
  readonly chats = this._chats.asReadonly();
  readonly chatMessages = this._chatMessages.asReadonly();
  readonly deletions = this._deletions.asReadonly();

  readonly ready = this._ready.asReadonly();
  readonly dirty = this._dirty.asReadonly();

  constructor() {
    hookOnDataDeletion(async () => {
      this.lastSyncTime = 0;

      this.ngZone.run(() => {
        this._folders.set([]);
        this._members.set([]);
        this._memberBoardMessages.set([]);
        this._memberNotes.set([]);
        this._front.set([]);
        this._customFields.set([]);
        this._customFieldValues.set([]);
        this._polls.set([]);
        this._pollAnswers.set([]);
        this._photoAlbums.set([]);
        this._chats.set([]);
        this._chatMessages.set([]);
        this._deletions.set([]);
      });
    });

    const req = window.indexedDB.open(IDB_NAME, IDB_VERSION);
    req.onerror = (e) => {
      console.error('Error opening IndexedDB:', e);
      alert('Failed to open IndexedDB!');
    };
    req.onblocked = () => {
      alert('Please close other tabs with Open Plural opened and refresh the page!');
    };
    req.onupgradeneeded = (e) => {
      // @ts-ignore
      const db: IDBDatabase = e.target.result;

      // Fallthrough intentional for incremental upgrades
      switch (e.oldVersion) {
        // @ts-ignore
        case 0: // Initial creation
          db.createObjectStore(IDB_FOLDERS, { keyPath: 'id' });
          db.createObjectStore(IDB_MEMBERS, { keyPath: 'id' });
          db.createObjectStore(IDB_FRONT, { keyPath: 'id' });
          db.createObjectStore(IDB_CUSTOM_FIELDS, { keyPath: 'id' });
          db.createObjectStore(IDB_CUSTOM_FIELD_VALUES, { keyPath: 'id' });
          db.createObjectStore(IDB_METADATA, { keyPath: 'key' });
          db.createObjectStore(IDB_DELETIONS, { keyPath: 'id' });
        // @ts-ignore
        case 1: // Added polls and poll answers
          db.createObjectStore(IDB_POLLS, { keyPath: 'id' });
          db.createObjectStore(IDB_POLL_ANSWERS, { keyPath: 'id' });
        // @ts-ignore
        case 2: // Added photo albums
          db.createObjectStore(IDB_PHOTO_ALBUMS, { keyPath: 'id' });
        // @ts-ignore
        case 3: // Added chats and chat messages
          db.createObjectStore(IDB_CHATS, { keyPath: 'id' });
          db.createObjectStore(IDB_CHAT_MESSAGES, { keyPath: 'id' });
        // @ts-ignore
        case 4: // Added member notes
          db.createObjectStore(IDB_MEMBER_NOTES, { keyPath: 'id' });
        // @ts-ignore
        case 5: // Added member board messages
          db.createObjectStore(IDB_MEMBER_BOARD_MESSAGES, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => {
      this.idb = req.result;

      // Load all data from IndexedDB
      Promise.all([
        this.readAll<any>(IDB_FOLDERS).then((f) => f.map(this.deserializeFolder)),
        this.readAll<any>(IDB_MEMBERS).then((m) => m.map(this.deserializeMember)),
        this.readAll<MemberBoardMessage>(IDB_MEMBER_BOARD_MESSAGES).then((n) => n.map(this.deserializeMemberBoardMessage)),
        this.readAll<MemberNote>(IDB_MEMBER_NOTES).then((n) => n.map(this.deserializeMemberNote)),
        this.readAll<FrontEntry>(IDB_FRONT).then((f) => f.map(this.deserializeFrontEntry)),
        this.readAll<CustomField>(IDB_CUSTOM_FIELDS).then((f) => f.map(this.deserializeCustomField)),
        this.readAll<CustomFieldDataValue>(IDB_CUSTOM_FIELD_VALUES).then((fv) => fv.map(this.deserializeCustomFieldValue)),
        this.readAll<Poll>(IDB_POLLS).then((p) => p.map(this.deserializePoll)),
        this.readAll<PollAnswer>(IDB_POLL_ANSWERS).then((pa) => pa.map(this.deserializePollAnswer)),
        this.readAll<PhotoAlbum>(IDB_PHOTO_ALBUMS).then((pa) => pa.map(this.deserializePhotoAlbum)),
        this.readAll<Chat>(IDB_CHATS).then((c) => c.map(this.deserializeChat)),
        this.readAll<ChatMessage>(IDB_CHAT_MESSAGES).then((cm) => cm.map(this.deserializeChatMessage)),
        this.readAll<Deletion>(IDB_DELETIONS).then((d) => d.map(this.deserializeDeletion)),
        this.getMetadata<string>('lastSyncTime'),
      ])
        .then(([folders, members, memberBoardMessages, memberNotes, front, customFields, customFieldValues, polls, pollAnswers, photoAlbums, chats, chatMessages, deletions, lastSyncTime]) => {
          this._folders.set(folders);
          this._members.set(members);
          this._memberBoardMessages.set(memberBoardMessages);
          this._memberNotes.set(memberNotes);
          this._front.set(front);
          this._customFields.set(customFields);
          this._customFieldValues.set(customFieldValues);
          this._polls.set(polls);
          this._pollAnswers.set(pollAnswers);
          this._photoAlbums.set(photoAlbums);
          this._chats.set(chats);
          this._chatMessages.set(chatMessages);
          this._deletions.set(deletions);
          if (lastSyncTime) {
            this.lastSyncTime = parseInt(lastSyncTime);
          }
          this._ready.set(true);
        })
        .catch((e) => {
          console.error('Error loading data from IndexedDB:', e);
          alert('Failed to load data from IndexedDB!');
        });
    };
  }

  async clear(): Promise<void> {
    await this.clearAll(IDB_FOLDERS);
    await this.clearAll(IDB_MEMBERS);
    await this.clearAll(IDB_MEMBER_BOARD_MESSAGES);
    await this.clearAll(IDB_MEMBER_NOTES);
    await this.clearAll(IDB_FRONT);
    await this.clearAll(IDB_CUSTOM_FIELDS);
    await this.clearAll(IDB_CUSTOM_FIELD_VALUES);
    await this.clearAll(IDB_POLLS);
    await this.clearAll(IDB_POLL_ANSWERS);
    await this.clearAll(IDB_PHOTO_ALBUMS);
    await this.clearAll(IDB_CHATS);
    await this.clearAll(IDB_CHAT_MESSAGES);
    await this.clearAll(IDB_METADATA);
    await this.clearAll(IDB_DELETIONS);
  }

  markDirty() {
    this._dirty.set(true);
  }

  async addFolder(folder: Folder): Promise<void> {
    await this.writeValue(IDB_FOLDERS, this.serializeFolder(folder));
    this._dirty.set(true);
    this.ngZone.run(() => this._folders.update((folders) => [...folders, folder]));
  }

  async addMember(member: Member): Promise<void> {
    await this.writeValue(IDB_MEMBERS, this.serializeMember(member));
    this._dirty.set(true);
    this.ngZone.run(() => this._members.update((members) => [...members, member]));
  }

  async addMemberBoardMessage(message: MemberBoardMessage): Promise<void> {
    await this.writeValue(IDB_MEMBER_BOARD_MESSAGES, this.serializeMemberBoardMessage(message));
    this._dirty.set(true);
    this.ngZone.run(() => this._memberBoardMessages.update((messages) => [...messages, message]));
  }

  async addMemberNote(note: MemberNote): Promise<void> {
    await this.writeValue(IDB_MEMBER_NOTES, this.serializeMemberNote(note));
    this._dirty.set(true);
    this.ngZone.run(() => this._memberNotes.update((notes) => [...notes, note]));
  }

  async addFrontEntry(frontEntry: FrontEntry): Promise<void> {
    await this.writeValue(IDB_FRONT, this.serializeFrontEntry(frontEntry));
    this._dirty.set(true);
    this.ngZone.run(() => this._front.update((front) => [...front, frontEntry]));
  }

  async addCustomField(field: CustomField): Promise<void> {
    await this.writeValue(IDB_CUSTOM_FIELDS, this.serializeCustomField(field));
    this._dirty.set(true);
    this.ngZone.run(() => this._customFields.update((fields) => [...fields, field]));
  }

  async addCustomFieldValue(value: CustomFieldDataValue): Promise<void> {
    await this.writeValue(IDB_CUSTOM_FIELD_VALUES, this.serializeCustomFieldValue(value));
    this._dirty.set(true);
    this.ngZone.run(() => this._customFieldValues.update((values) => [...values, value]));
  }

  async addPoll(poll: Poll): Promise<void> {
    await this.writeValue(IDB_POLLS, this.serializePoll(poll));
    this._dirty.set(true);
    this.ngZone.run(() => this._polls.update((polls) => [...polls, poll]));
  }

  async addPollAnswer(answer: PollAnswer): Promise<void> {
    await this.writeValue(IDB_POLL_ANSWERS, this.serializePollAnswer(answer));
    this._dirty.set(true);
    this.ngZone.run(() => this._pollAnswers.update((answers) => [...answers, answer]));
  }

  async addPhotoAlbum(album: PhotoAlbum): Promise<void> {
    await this.writeValue(IDB_PHOTO_ALBUMS, this.serializePhotoAlbum(album));
    this._dirty.set(true);
    this.ngZone.run(() => this._photoAlbums.update((albums) => [...albums, album]));
  }

  async addChat(chat: Chat): Promise<void> {
    await this.writeValue(IDB_CHATS, this.serializeChat(chat));
    this._dirty.set(true);
    this.ngZone.run(() => this._chats.update((chats) => [...chats, chat]));
  }

  async addChatMessage(chatMessage: ChatMessage): Promise<void> {
    await this.writeValue(IDB_CHAT_MESSAGES, this.serializeChatMessage(chatMessage));
    this._dirty.set(true);
    this.ngZone.run(() => this._chatMessages.update((chatMessages) => [...chatMessages, chatMessage]));
  }

  async updateFolder(folder: Folder): Promise<void> {
    await this.writeValue(IDB_FOLDERS, this.serializeFolder(folder));
    this._dirty.set(true);
    this.ngZone.run(() => this._folders.update((folders) => folders.map((f) => f.id === folder.id ? folder : f)));
  }

  async updateMember(member: Member): Promise<void> {
    await this.writeValue(IDB_MEMBERS, this.serializeMember(member));
    this._dirty.set(true);
    this.ngZone.run(() => this._members.update((members) => members.map((m) => m.id === member.id ? member : m)));
  }

  async updateMemberBoardMessage(message: MemberBoardMessage): Promise<void> {
    await this.writeValue(IDB_MEMBER_BOARD_MESSAGES, this.serializeMemberBoardMessage(message));
    this._dirty.set(true);
    this.ngZone.run(() => this._memberBoardMessages.update((messages) => messages.map((m) => m.id === message.id ? message : m)));
  }

  async updateMemberNote(note: MemberNote): Promise<void> {
    await this.writeValue(IDB_MEMBER_NOTES, this.serializeMemberNote(note));
    this._dirty.set(true);
    this.ngZone.run(() => this._memberNotes.update((notes) => notes.map((n) => n.id === note.id ? note : n)));
  }

  async updateFrontEntry(frontEntry: FrontEntry): Promise<void> {
    await this.writeValue(IDB_FRONT, this.serializeFrontEntry(frontEntry));
    this._dirty.set(true);
    this.ngZone.run(() => this._front.update((front) => front.map((f) => f.id === frontEntry.id ? frontEntry : f)));
  }

  async updateCustomField(field: CustomField): Promise<void> {
    await this.writeValue(IDB_CUSTOM_FIELDS, this.serializeCustomField(field));
    this._dirty.set(true);
    this.ngZone.run(() => this._customFields.update((fields) => fields.map((f) => f.id === field.id ? field : f)));
  }

  async updateCustomFieldValue(value: CustomFieldDataValue): Promise<void> {
    await this.writeValue(IDB_CUSTOM_FIELD_VALUES, this.serializeCustomFieldValue(value));
    this._dirty.set(true);
    this.ngZone.run(() => this._customFieldValues.update((values) => values.map((fv) => fv.id === value.id ? value : fv)));
  }

  async updatePoll(poll: Poll): Promise<void> {
    await this.writeValue(IDB_POLLS, this.serializePoll(poll));
    this._dirty.set(true);
    this.ngZone.run(() => this._polls.update((polls) => polls.map((p) => p.id === poll.id ? poll : p)));
  }

  async updatePollAnswer(answer: PollAnswer): Promise<void> {
    await this.writeValue(IDB_POLL_ANSWERS, this.serializePollAnswer(answer));
    this._dirty.set(true);
    this.ngZone.run(() => this._pollAnswers.update((answers) => answers.map((pa) => pa.id === answer.id ? answer : pa)));
  }

  async updatePhotoAlbum(album: PhotoAlbum): Promise<void> {
    await this.writeValue(IDB_PHOTO_ALBUMS, this.serializePhotoAlbum(album));
    this._dirty.set(true);
    this.ngZone.run(() => this._photoAlbums.update((albums) => albums.map((a) => a.id === album.id ? album : a)));
  }

  async updateChat(chat: Chat): Promise<void> {
    await this.writeValue(IDB_CHATS, this.serializeChat(chat));
    this._dirty.set(true);
    this.ngZone.run(() => this._chats.update((chats) => chats.map((c) => c.id === chat.id ? chat : c)));
  }

  async updateChatMessage(chatMessage: ChatMessage): Promise<void> {
    await this.writeValue(IDB_CHAT_MESSAGES, this.serializeChatMessage(chatMessage));
    this._dirty.set(true);
    this.ngZone.run(() => this._chatMessages.update((chatMessages) => chatMessages.map((cm) => cm.id === chatMessage.id ? chatMessage : cm)));
  }

  async removeFolderRecursively(folderId: FolderId, remoteId: bigint | null): Promise<void> {
    const folderIds = [{id: folderId, remoteId}];
    do {
      let foundChild = false;
      for (const {id} of folderIds) {
        const childFolders = this.folders().filter((f) => f.parentId === id);
        const newChildFolders = childFolders.filter((f) => !folderIds.some(({id}) => id === f.id));
        if (newChildFolders.length > 0) {
          folderIds.push(...newChildFolders.map((f) => {
            return {
              id: f.id,
              remoteId: f.remoteId
            };
          }));
          foundChild = true;
        }
      }
      if (!foundChild) {
        break;
      }
    } while (true);

    for (const {id, remoteId} of folderIds) {
      await this.removeFolder(id, remoteId);
    }

    const members = this.members().filter((m) => m.folders.some((fid) => folderIds.some((f) => f.id === fid)));
    const updatedAt = truncateCurrentDate();
    for (const member of members) {
      await this.updateMember({
        ...member,
        folders: member.folders.filter((fid) => !folderIds.some((f) => f.id === fid)),
        updatedAt,
      });
    }
  }

  async removeFolder(folderId: FolderId, remoteId: FolderId | null): Promise<void> {
    await this.deleteValue(IDB_FOLDERS, folderId.toString());
    if (remoteId) {
      await this.logDeletion(folderId, remoteId, FOLDER_DELETION_TYPE);
    }
    this._dirty.set(true);
    this.ngZone.run(() => this._folders.update((folders) => folders.filter((folder) => folder.id !== folderId)));
  }

  async removeMember(memberId: MemberId, remoteId: MemberId | null): Promise<void> {
    await this.deleteValue(IDB_MEMBERS, memberId.toString());
    if (remoteId) {
      await this.logDeletion(memberId, remoteId, MEMBER_DELETION_TYPE);
    }
    this._dirty.set(true);
    this.ngZone.run(() => this._members.update((members) => members.filter((member) => member.id !== memberId)));
  }

  async removeMemberBoardMessage(messageId: MemberBoardMessageId, remoteId: MemberBoardMessageId | null): Promise<void> {
    await this.deleteValue(IDB_MEMBER_BOARD_MESSAGES, messageId.toString());
    if (remoteId) {
      await this.logDeletion(messageId, remoteId, MEMBER_BOARD_DELETION_TYPE);
    }
    this._dirty.set(true);
    this.ngZone.run(() => this._memberBoardMessages.update((messages) => messages.filter((message) => message.id !== messageId)));
  }

  async removeMemberNote(noteId: MemberNoteId, remoteId: MemberNoteId | null): Promise<void> {
    await this.deleteValue(IDB_MEMBER_NOTES, noteId.toString());
    if (remoteId) {
      await this.logDeletion(noteId, remoteId, MEMBER_NOTE_DELETION_TYPE);
    }
    this._dirty.set(true);
    this.ngZone.run(() => this._memberNotes.update((notes) => notes.filter((note) => note.id !== noteId)));
  }

  async removeFrontEntry(frontEntryId: FrontEntryId): Promise<void> {
    await this.deleteValue(IDB_FRONT, frontEntryId.toString());
    this._dirty.set(true);
    this.ngZone.run(() => this._front.update((front) => front.filter((entry) => entry.id !== frontEntryId)));
  }

  async removeCustomField(customFieldId: CustomFieldId, remoteId: CustomFieldId | null): Promise<void> {
    await this.deleteValue(IDB_CUSTOM_FIELDS, customFieldId.toString());
    if (remoteId) {
      await this.logDeletion(customFieldId, remoteId, CUSTOM_FIELD_DELETION_TYPE);
    }
    this._dirty.set(true);
    this.ngZone.run(() => this._customFields.update((fields) => fields.filter((field) => field.id !== customFieldId)));
  }

  async removeCustomFieldValue(customFieldDataId: CustomFieldDataId, remoteId: CustomFieldDataId | null): Promise<void> {
    await this.deleteValue(IDB_CUSTOM_FIELD_VALUES, customFieldDataId.toString());
    if (remoteId) {
      await this.logDeletion(customFieldDataId, remoteId, CUSTOM_FIELD_DATA_DELETION_TYPE);
    }
    this._dirty.set(true);
    this.ngZone.run(() => this._customFieldValues.update((values) => values.filter((value) => value.id !== customFieldDataId)));
  }

  async removePoll(pollId: PollId, remoteId: PollId | null): Promise<void> {
    await this.deleteValue(IDB_POLLS, pollId.toString());
    if (remoteId) {
      await this.logDeletion(pollId, remoteId, POLL_DELETION_TYPE);
    }
    this._dirty.set(true);
    this.ngZone.run(() => this._polls.update((polls) => polls.filter((poll) => poll.id !== pollId)));
  }

  async removePollAnswer(pollAnswerId: PollId, remoteId: PollId | null): Promise<void> {
    await this.deleteValue(IDB_POLL_ANSWERS, pollAnswerId.toString());
    if (remoteId) {
      await this.logDeletion(pollAnswerId, remoteId, POLL_ANSWER_DELETION_TYPE);
    }
    this._dirty.set(true);
    this.ngZone.run(() => this._pollAnswers.update((answers) => answers.filter((answer) => answer.id !== pollAnswerId)));
  }

  async removePhotoAlbum(photoAlbumId: PhotoAlbumId, remoteId: PhotoAlbumId | null): Promise<void> {
    await this.deleteValue(IDB_PHOTO_ALBUMS, photoAlbumId.toString());
    if (remoteId) {
      await this.logDeletion(photoAlbumId, remoteId, PHOTO_ALBUM_DELETION_TYPE);
    }
    this._dirty.set(true);
    this.ngZone.run(() => this._photoAlbums.update((albums) => albums.filter((album) => album.id !== photoAlbumId)));
  }

  async removeChat(chatId: ChatId, remoteId: ChatId | null): Promise<void> {
    await this.deleteValue(IDB_CHATS, chatId.toString());
    if (remoteId) {
      await this.logDeletion(chatId, remoteId, CHAT_DELETION_TYPE);
    }
    this._dirty.set(true);
    this.ngZone.run(() => this._chats.update((chats) => chats.filter((chat) => chat.id !== chatId)));
  }

  async removeChatMessage(chatMessageId: ChatId, remoteId: ChatId | null): Promise<void> {
    await this.deleteValue(IDB_CHAT_MESSAGES, chatMessageId.toString());
    if (remoteId) {
      await this.logDeletion(chatMessageId, remoteId, CHAT_MESSAGE_DELETION_TYPE);
    }
    this._dirty.set(true);
    this.ngZone.run(() => this._chatMessages.update((chatMessages) => chatMessages.filter((chatMessage) => chatMessage.id !== chatMessageId)));
  }

  async setMetadata(key: string, value: any): Promise<void> {
    await this.writeValue(IDB_METADATA, { key, value });
  }

  async getMetadata<T>(key: string): Promise<T> {
    const res = await this.readValue(IDB_METADATA, key);
    return res?.value;
  }

  async finalizeSync(syncTime: number): Promise<void> {
    this.lastSyncTime = syncTime;
    await this.setMetadata('lastSyncTime', this.lastSyncTime.toString());
    await this.clearAll(IDB_DELETIONS);
    this.ngZone.run(() => this._dirty.set(false));
  }

  async logDeletion(localId: bigint, resourceId: bigint | null, resourceType: string): Promise<void> {
    const deletion: Deletion = {
      id: generateLocalId(),
      localId,
      resourceId,
      resourceType,
    };
    await this.writeValue(IDB_DELETIONS, this.serializeDeletion(deletion));
    this._dirty.set(true);
    this.ngZone.run(() => this._deletions.update((deletions) => [...deletions, deletion]));
  }

  getLastSyncTime(): number {
    return this.lastSyncTime;
  }

  private serializeFolder(folder: Folder): any {
    return {
      ...folder,
      id: folder.id.toString(),
      remoteId: folder.remoteId?.toString() || null,
      parentId: folder.parentId?.toString() || null,
      sort: folder.sort.toString(),
    };
  }

  private deserializeFolder(folder: any): Folder {
    return {
      ...folder,
      id: BigInt(folder.id),
      remoteId: folder.remoteId ? BigInt(folder.remoteId) : null,
      parentId: folder.parentId ? BigInt(folder.parentId) : null,
      sort: folder.sort ? BigInt(folder.sort) : 0n,
    };
  }

  private serializeMember(member: Member): any {
    return {
      ...member,
      id: member.id.toString(),
      remoteId: member.remoteId?.toString() || null,
      folders: member.folders.map((f) => f.toString()),
      sort: member.sort.toString(),
    };
  }

  private deserializeMember(member: any): Member {
    return {
      ...member,
      id: BigInt(member.id),
      remoteId: member.remoteId ? BigInt(member.remoteId) : null,
      pkId: member.pkId || null,
      folders: member.folders.map((f: string) => BigInt(f)),
      sort: member.sort ? BigInt(member.sort) : 0n,
    };
  }

  private serializeMemberBoardMessage(message: MemberBoardMessage): any {
    return {
      ...message,
      id: message.id.toString(),
      remoteId: message.remoteId?.toString() || null,
      memberId: message.memberId.toString(),
      authorId: message.authorId.toString(),
    };
  }

  private deserializeMemberBoardMessage(message: any): MemberBoardMessage {
    return {
      ...message,
      id: BigInt(message.id),
      remoteId: message.remoteId ? BigInt(message.remoteId) : null,
      memberId: BigInt(message.memberId),
      authorId: BigInt(message.authorId),
    };
  }

  private serializeMemberNote(note: MemberNote): any {
    return {
      ...note,
      id: note.id.toString(),
      remoteId: note.remoteId?.toString() || null,
      memberId: note.memberId.toString(),
      sort: note.sort.toString(),
    };
  }

  private deserializeMemberNote(note: any): MemberNote {
    return {
      ...note,
      id: BigInt(note.id),
      remoteId: note.remoteId ? BigInt(note.remoteId) : null,
      memberId: BigInt(note.memberId),
      sort: note.sort ? BigInt(note.sort) : 0n,
    };
  }

  private serializeFrontEntry(frontEntry: FrontEntry): any {
    return {
      ...frontEntry,
      id: frontEntry.id.toString(),
      remoteId: frontEntry.remoteId?.toString() || null,
      member: frontEntry.member.toString(),
    };
  }

  private deserializeFrontEntry(frontEntry: any): FrontEntry {
    return {
      ...frontEntry,
      id: BigInt(frontEntry.id),
      remoteId: frontEntry.remoteId ? BigInt(frontEntry.remoteId) : null,
      member: BigInt(frontEntry.member),
    };
  }

  private serializeCustomField(customField: CustomField): any {
    return {
      ...customField,
      id: customField.id.toString(),
      remoteId: customField.remoteId?.toString() || null,
    };
  }

  private deserializeCustomField(customField: any): CustomField {
    return {
      ...customField,
      id: BigInt(customField.id),
      remoteId: customField.remoteId ? BigInt(customField.remoteId) : null,
    };
  }

  private serializeCustomFieldValue(customFieldValue: CustomFieldDataValue): any {
    return {
      ...customFieldValue,
      id: customFieldValue.id.toString(),
      remoteId: customFieldValue.remoteId?.toString() || null,
      fieldId: customFieldValue.fieldId.toString(),
      memberId: customFieldValue.memberId.toString(),
    };
  }

  private deserializeCustomFieldValue(customFieldValue: any): CustomFieldDataValue {
    return {
      ...customFieldValue,
      id: BigInt(customFieldValue.id),
      remoteId: customFieldValue.remoteId ? BigInt(customFieldValue.remoteId) : null,
      fieldId: BigInt(customFieldValue.fieldId),
      memberId: BigInt(customFieldValue.memberId),
    };
  }

  private serializePoll(poll: Poll): any {
    return {
      ...poll,
      id: poll.id.toString(),
      remoteId: poll.remoteId?.toString() || null,
    };
  }

  private deserializePoll(poll: any): Poll {
    return {
      ...poll,
      id: BigInt(poll.id),
      remoteId: poll.remoteId ? BigInt(poll.remoteId) : null,
    };
  }

  private serializePollAnswer(answer: PollAnswer): any {
    return {
      ...answer,
      id: answer.id.toString(),
      remoteId: answer.remoteId?.toString() || null,
      pollId: answer.pollId.toString(),
      memberId: answer.memberId.toString(),
      answer: answer.answer.toString(),
    };
  }

  private deserializePollAnswer(answer: any): PollAnswer {
    return {
      ...answer,
      id: BigInt(answer.id),
      remoteId: answer.remoteId ? BigInt(answer.remoteId) : null,
      pollId: BigInt(answer.pollId),
      memberId: BigInt(answer.memberId),
      answer: BigInt(answer.answer),
    };
  }

  private serializePhotoAlbum(album: PhotoAlbum): any {
    return {
      ...album,
      id: album.id.toString(),
      remoteId: album.remoteId?.toString() || null,
      memberId: album.memberId.toString(),
      sort: album.sort.toString(),
    };
  }

  private deserializePhotoAlbum(album: any): PhotoAlbum {
    return {
      ...album,
      id: BigInt(album.id),
      remoteId: album.remoteId ? BigInt(album.remoteId) : null,
      memberId: BigInt(album.memberId),
      sort: BigInt(album.sort),
    };
  }

  private serializeChat(chat: Chat): any {
    return {
      ...chat,
      id: chat.id.toString(),
      remoteId: chat.remoteId?.toString() || null,
    };
  }

  private deserializeChat(chat: any): Chat {
    return {
      ...chat,
      id: BigInt(chat.id),
      remoteId: chat.remoteId ? BigInt(chat.remoteId) : null,
    };
  }

  private serializeChatMessage(chatMessage: ChatMessage): any {
    return {
      ...chatMessage,
      id: chatMessage.id.toString(),
      remoteId: chatMessage.remoteId?.toString() || null,
      chatId: chatMessage.chatId.toString(),
      memberId: chatMessage.memberId.toString(),
    };
  }

  private deserializeChatMessage(chatMessage: any): ChatMessage {
    return {
      ...chatMessage,
      id: BigInt(chatMessage.id),
      remoteId: chatMessage.remoteId ? BigInt(chatMessage.remoteId) : null,
      chatId: BigInt(chatMessage.chatId),
      memberId: BigInt(chatMessage.memberId),
    };
  }

  private serializeDeletion(deletion: Deletion): any {
    return {
      ...deletion,
      id: deletion.id.toString(),
      localId: deletion.localId.toString(),
      resourceId: deletion.resourceId?.toString() || null,
    };
  }

  private deserializeDeletion(deletion: any): Deletion {
    return {
      ...deletion,
      id: BigInt(deletion.id),
      localId: BigInt(deletion.localId),
      resourceId: deletion.resourceId ? BigInt(deletion.resourceId) : null,
    };
  }

  private deleteValue(storeName: string, key: string): Promise<void> {
    return new Promise((resolve, reject) => {
      const store = this.getObjectStore(storeName, 'readwrite');
      const req = store.delete(key);
      req.onerror = reject;
      req.onsuccess = () => resolve();
    });
  }

  private writeValue(storeName: string, value: any): Promise<void> {
    return new Promise((resolve, reject) => {
      const store = this.getObjectStore(storeName, 'readwrite');
      const req = store.put(value);
      req.onerror = reject;
      req.onsuccess = () => resolve();
    });
  }

  private readValue(storeName: string, key: string): Promise<any> {
    return new Promise((resolve, reject) => {
      const store = this.getObjectStore(storeName, 'readonly');
      const req = store.get(key);
      req.onerror = reject;
      req.onsuccess = (e) => {
        // @ts-ignore
        resolve(e.target.result);
      };
    });
  }

  private readAll<T>(storeName: string): Promise<T[]> {
    return new Promise((resolve, reject) => {
      const store = this.getObjectStore(storeName, 'readonly');
      const req = store.getAll();
      req.onerror = reject;
      req.onsuccess = (e) => {
        // @ts-ignore
        resolve(e.target.result);
      };
    });
  }

  private clearAll(storeName: string): Promise<void> {
    return new Promise((resolve, reject) => {
      const store = this.getObjectStore(storeName, 'readwrite');
      const req = store.clear();
      req.onerror = reject;
      req.onsuccess = (e) => {
        // @ts-ignore
        resolve(e.target.result);
      }
    });
  }

  private getObjectStore(storeName: string, modeName: 'readonly' | 'readwrite'): IDBObjectStore {
    const transaction = this.idb!.transaction(storeName, modeName);
    return transaction.objectStore(storeName);
  }

  async persistStorage() {
    // @ts-ignore
    if (navigator.storage && navigator.storage.persist) {
      const result = await navigator.storage.persist();
      if (result) {
        return;
      }
    }
    if (WARN_NON_PERSISTENT) {
      if ('serviceWorker' in navigator) {
        const registration = await navigator.serviceWorker.getRegistration();
        if (registration && registration.active) {
          alert('The browser has denied us persistent storage!\n\nPlease check your browser settings to allow persistent storage for this site. Until then, your data might be cleared by the browser when it needs to free up space.');
          return;
        }
      }
      alert('The browser has denied us persistent storage!\n\nIn most cases, this can be resolved by installing this website. If you\'re unsure how to install it, search for options such as "Install" or "Add to Homescreen" in your browser. Until then, your data might be cleared by the browser when it needs to free up space.');
    }
  }
}
