import { inject, Injectable, signal } from '@angular/core';
import { WebService } from './WebService';
import { LocalStorageService } from './LocalStorageService';
import { AccountService } from './AccountService';
import { generateLocalId } from '../util/IdGenerator';
import {
  translateChatMessage,
  translateCustomFieldDataValue,
  translateFolder,
  translateFrontEntry,
  translateMember,
  translateMemberBoardMessage,
  translateMemberNote,
  translatePhotoAlbum,
  translatePollAnswer,
} from '../util/IdTranslator';
import { TranslateService } from '@ngx-translate/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ToastService } from './ToastService';
import {SettingsService} from './SettingsService';
import { FrontEntry, FrontEntryId } from './model/Front';
import { Deletion } from './model/Deletion';
import { FOLDER_DELETION_TYPE } from './model/Folder';
import { MEMBER_DELETION_TYPE } from './model/Member';
import { MEMBER_BOARD_DELETION_TYPE } from './model/MemberBoard';
import { MEMBER_NOTE_DELETION_TYPE } from './model/MemberNote';
import { CUSTOM_FIELD_DATA_DELETION_TYPE, CUSTOM_FIELD_DELETION_TYPE } from './model/Field';
import { POLL_ANSWER_DELETION_TYPE, POLL_DELETION_TYPE } from './model/Poll';
import { PHOTO_ALBUM_DELETION_TYPE } from './model/Gallery';
import { CHAT_DELETION_TYPE, CHAT_MESSAGE_DELETION_TYPE } from './model/Chat';

type Syncable = { id: bigint; remoteId: bigint | null; updatedAt: string; };

@Injectable({providedIn: 'root'})
export class SyncService {
  private readonly translate = inject(TranslateService);
  private readonly accountService = inject(AccountService);
  private readonly localStorageService = inject(LocalStorageService);
  private readonly settingsService = inject(SettingsService);
  private readonly toastService = inject(ToastService);
  private readonly webService = inject(WebService);

  private readonly syncFailed = toSignal<string>(this.translate.getStreamOnTranslationChange('sync.failed'), {
    initialValue: null,
  });
  private readonly syncFinished = toSignal<string>(this.translate.getStreamOnTranslationChange('sync.finished'), {
    initialValue: null,
  });
  private readonly frontSyncFailed = toSignal<string>(this.translate.getStreamOnTranslationChange('sync.front.failed'), {
    initialValue: null,
  });
  private readonly frontSyncFinished = toSignal<string>(this.translate.getStreamOnTranslationChange('sync.front.finished'), {
    initialValue: null,
  });
  private readonly frontSyncRetrying = toSignal<string>(this.translate.getStreamOnTranslationChange('sync.front.retry'), {
    initialValue: null,
  });

  private readonly _syncInProgress = signal(false);
  private readonly _syncQueued = signal(false);

  readonly syncInProgress = this._syncInProgress.asReadonly();

  async frontSync(recurse: number = 0): Promise<void> {
    if (this.syncInProgress()) {
      return;
    }

    if (recurse > 10) {
      console.error('[SyncService] Front sync failed after 10 recursive attempts. Giving up.');
      return;
    }

    let frontSyncRequired = false;
    try {
      this._syncInProgress.set(true);

      console.log('[SyncService] Front sync running...');

      const front = this.localStorageService.front();
      const syncResponse = await this.webService.syncFront({
        front: this.getTranslatedItems({ repeat: false }, front,
          (frontEntry) => translateFrontEntry(this.localStorageService, frontEntry, 'remoteId'),
          (id, _) => this.localStorageService.removeFrontEntry(id)),
      });
      frontSyncRequired = await this.syncFront(front, syncResponse.assignFront, syncResponse.front);

      console.log('[SyncService] Front sync completed');

      if (!frontSyncRequired && this.settingsService.settings().showSyncToast) {
        const frontSyncFinished = this.frontSyncFinished();
        if (frontSyncFinished) {
          this.toastService.sendToast(frontSyncFinished, 'alert-success');
        }
      }
      return;
    } catch (e) {
      frontSyncRequired = false;
      console.error('[SyncService] Front sync failed', e);
      const frontSyncFailed = this.frontSyncFailed();
      if (frontSyncFailed) {
        this.toastService.sendToast(frontSyncFailed, 'alert-warning');
      }
    } finally {
      this._syncInProgress.set(false);
      if (frontSyncRequired) {
        const frontSyncRetrying = this.frontSyncRetrying();
        if (frontSyncRetrying) {
          this.toastService.sendToast(frontSyncRetrying, 'alert-warning');
        }
        await this.frontSync(recurse + 1);
      }
    }

    console.log('[SyncService] Trying full sync after front sync failure...');
    await this.fullSync();
  }

  async fullSync(recurse: number = 0): Promise<void> {
    const syncInProgress = this.syncInProgress();
    if (!this.localStorageService.ready() || !this.localStorageService.dirty() || syncInProgress) {
      if (syncInProgress) {
        this._syncQueued.set(true);
      }
      return;
    }

    if (recurse > 10) {
      console.error('[SyncService] Full sync failed after 10 recursive attempts. Giving up.');
      return;
    }

    let frontSyncRequired = false;
    try {
      this._syncInProgress.set(true);

      console.log('[SyncService] Syncing...');

      let lastSyncTime = this.localStorageService.getLastSyncTime();
      if (!lastSyncTime) {
        lastSyncTime = 0;
      }

      const doServerUpdates = !this.accountService.virtualSessionToken();

      const folders = this.localStorageService.folders();
      const members = this.localStorageService.members();
      const memberBoardMessages = this.localStorageService.memberBoardMessages();
      const memberNotes = this.localStorageService.memberNotes();
      const customFields = this.localStorageService.customFields();
      const customFieldValues = this.localStorageService.customFieldValues();
      const polls = this.localStorageService.polls();
      const pollAnswers = this.localStorageService.pollAnswers();
      const photoAlbums = this.localStorageService.photoAlbums();
      const chats = this.localStorageService.chats();
      const chatMessages = this.localStorageService.chatMessages();
      const front = this.localStorageService.front();

      const { known: knownFolders, updated: updatedFolders } = this.getKnownAndUpdated(folders, lastSyncTime, doServerUpdates);
      const { known: knownMembers, updated: updatedMembers } = this.getKnownAndUpdated(members, lastSyncTime, doServerUpdates);
      const { known: knownMemberBoardMessages, updated: updatedMemberBoardMessages } = this.getKnownAndUpdated(memberBoardMessages, lastSyncTime, doServerUpdates);
      const { known: knownMemberNotes, updated: updatedMemberNotes } = this.getKnownAndUpdated(memberNotes, lastSyncTime, doServerUpdates);
      const { known: knownFields, updated: updatedFields } = this.getKnownAndUpdated(customFields, lastSyncTime, doServerUpdates);
      const { known: knownFieldValues, updated: updatedFieldValues } = this.getKnownAndUpdated(customFieldValues, lastSyncTime, doServerUpdates);
      const { known: knownPolls, updated: updatedPolls } = this.getKnownAndUpdated(polls, lastSyncTime, doServerUpdates);
      const { known: knownPollAnswers, updated: updatedPollAnswers } = this.getKnownAndUpdated(pollAnswers, lastSyncTime, doServerUpdates);
      const { known: knownPhotoAlbums, updated: updatedPhotoAlbums } = this.getKnownAndUpdated(photoAlbums, lastSyncTime, doServerUpdates);
      const { known: knownChats, updated: updatedChats } = this.getKnownAndUpdated(chats, lastSyncTime, doServerUpdates);
      const { known: knownChatMessages, updated: updatedChatMessages } = this.getKnownAndUpdated(chatMessages, lastSyncTime, doServerUpdates);

      const deleted = doServerUpdates ? this.localStorageService.deletions() : [];
      const frontState = {
        repeat: false,
      };

      const syncResponse = await this.webService.sync({
        time: new Date(lastSyncTime).toISOString(),
        known: {
          folders: knownFolders,
          members: knownMembers,
          memberBoardMessages: knownMemberBoardMessages,
          memberNotes: knownMemberNotes,
          fields: knownFields,
          fieldValues: knownFieldValues,
          polls: knownPolls,
          pollAnswers: knownPollAnswers,
          photoAlbums: knownPhotoAlbums,
          chatChannels: knownChats,
          chatMessages: knownChatMessages,
        },
        updated: this.skipEmptyObject({
          folders: this.getTranslatedItems(frontState, updatedFolders, (folder) => translateFolder(this.localStorageService, updatedFolders, folder, 'remoteId'), this.localStorageService.removeFolderRecursively.bind(this.localStorageService)),
          members: this.getTranslatedItems(frontState, updatedMembers, (member) => translateMember(this.localStorageService, member, 'remoteId'), this.localStorageService.removeMember.bind(this.localStorageService)),
          memberBoardMessages: this.getTranslatedItems(frontState, updatedMemberBoardMessages, (message) => translateMemberBoardMessage(this.localStorageService, message, 'remoteId'), this.localStorageService.removeMemberBoardMessage.bind(this.localStorageService)),
          memberNotes: this.getTranslatedItems(frontState, updatedMemberNotes, (note) => translateMemberNote(this.localStorageService, note, 'remoteId'), this.localStorageService.removeMemberNote.bind(this.localStorageService)),
          fields: this.getTranslatedItems(frontState, updatedFields, (field) => field, this.localStorageService.removeCustomField.bind(this.localStorageService)),
          fieldValues: this.getTranslatedItems(frontState, updatedFieldValues, (value) => translateCustomFieldDataValue(this.localStorageService, value, 'remoteId'), this.localStorageService.removeCustomFieldValue.bind(this.localStorageService)),
          polls: this.getTranslatedItems(frontState, updatedPolls, (poll) => poll, this.localStorageService.removePoll.bind(this.localStorageService)),
          pollAnswers: this.getTranslatedItems(frontState, updatedPollAnswers, (answer) => translatePollAnswer(this.localStorageService, answer, 'remoteId'), this.localStorageService.removePollAnswer.bind(this.localStorageService)),
          photoAlbums: this.getTranslatedItems(frontState, updatedPhotoAlbums, (album) => translatePhotoAlbum(this.localStorageService, album, 'remoteId'), this.localStorageService.removePhotoAlbum.bind(this.localStorageService)),
          chatChannels: this.getTranslatedItems(frontState, updatedChats, (chat) => chat, this.localStorageService.removeChat.bind(this.localStorageService)),
          chatMessages: this.getTranslatedItems(frontState, updatedChatMessages, (chatMessage) => translateChatMessage(this.localStorageService, chatMessage, 'remoteId'), this.localStorageService.removeChatMessage.bind(this.localStorageService)),
        }),
        deleted: this.skipEmptyObject({
          folders: this.getDeletedItems(deleted, FOLDER_DELETION_TYPE),
          members: this.getDeletedItems(deleted, MEMBER_DELETION_TYPE),
          memberBoardMessages: this.getDeletedItems(deleted, MEMBER_BOARD_DELETION_TYPE),
          memberNotes: this.getDeletedItems(deleted, MEMBER_NOTE_DELETION_TYPE),
          fields: this.getDeletedItems(deleted, CUSTOM_FIELD_DELETION_TYPE),
          fieldValues: this.getDeletedItems(deleted, CUSTOM_FIELD_DATA_DELETION_TYPE),
          polls: this.getDeletedItems(deleted, POLL_DELETION_TYPE),
          pollAnswers: this.getDeletedItems(deleted, POLL_ANSWER_DELETION_TYPE),
          photoAlbums: this.getDeletedItems(deleted, PHOTO_ALBUM_DELETION_TYPE),
          chatChannels: this.getDeletedItems(deleted, CHAT_DELETION_TYPE),
          chatMessages: this.getDeletedItems(deleted, CHAT_MESSAGE_DELETION_TYPE),
        }),
        front: this.getTranslatedItems(frontState, front,
          (frontEntry) => translateFrontEntry(this.localStorageService, frontEntry, 'remoteId'),
          (id, _) => this.localStorageService.removeFrontEntry(id)),
      });

      await this.doLocalUpdates(
        folders,
        updatedFolders,
        syncResponse.delete?.folders,
        syncResponse.assign?.folders,
        syncResponse.update?.folders,
        'parentId',
        (folder) => translateFolder(this.localStorageService, syncResponse.update?.folders || [], folder, 'id'),
        async (folder) => await this.localStorageService.addFolder(folder),
        async (folder) => await this.localStorageService.updateFolder(folder),
        async (folderId) => await this.localStorageService.removeFolderRecursively(folderId, null),
      );
      await this.doLocalUpdates(
        members,
        updatedMembers,
        syncResponse.delete?.members,
        syncResponse.assign?.members,
        syncResponse.update?.members,
        null,
        (member) => translateMember(this.localStorageService, member, 'id'),
        async (member) => await this.localStorageService.addMember(member),
        async (member) => await this.localStorageService.updateMember(member),
        async (memberId) => await this.localStorageService.removeMember(memberId, null),
      );
      await this.doLocalUpdates(
        memberBoardMessages,
        updatedMemberBoardMessages,
        syncResponse.delete?.memberBoardMessages,
        syncResponse.assign?.memberBoardMessages,
        syncResponse.update?.memberBoardMessages,
        null,
        (message) => translateMemberBoardMessage(this.localStorageService, message, 'id'),
        async (message) => await this.localStorageService.addMemberBoardMessage(message),
        async (message) => await this.localStorageService.updateMemberBoardMessage(message),
        async (messageId) => await this.localStorageService.removeMemberBoardMessage(messageId, null),
      );
      await this.doLocalUpdates(
        memberNotes,
        updatedMemberNotes,
        syncResponse.delete?.memberNotes,
        syncResponse.assign?.memberNotes,
        syncResponse.update?.memberNotes,
        null,
        (note) => translateMemberNote(this.localStorageService, note, 'id'),
        async (note) => await this.localStorageService.addMemberNote(note),
        async (note) => await this.localStorageService.updateMemberNote(note),
        async (noteId) => await this.localStorageService.removeMemberNote(noteId, null),
      );
      await this.doLocalUpdates(
        customFields,
        updatedFields,
        syncResponse.delete?.fields,
        syncResponse.assign?.fields,
        syncResponse.update?.fields,
        null,
        (field) => field,
        async (field) => await this.localStorageService.addCustomField(field),
        async (field) => await this.localStorageService.updateCustomField(field),
        async (fieldId) => await this.localStorageService.removeCustomField(fieldId, null),
      );
      await this.doLocalUpdates(
        customFieldValues,
        updatedFieldValues,
        syncResponse.delete?.fieldValues,
        syncResponse.assign?.fieldValues,
        syncResponse.update?.fieldValues,
        null,
        (value) => translateCustomFieldDataValue(this.localStorageService, value, 'id'),
        async (value) => await this.localStorageService.addCustomFieldValue(value),
        async (value) => await this.localStorageService.updateCustomFieldValue(value),
        async (valueId) => await this.localStorageService.removeCustomFieldValue(valueId, null),
      );
      await this.doLocalUpdates(
        polls,
        updatedPolls,
        syncResponse.delete?.polls,
        syncResponse.assign?.polls,
        syncResponse.update?.polls,
        null,
        (poll) => poll,
        async (poll) => await this.localStorageService.addPoll(poll),
        async (poll) => await this.localStorageService.updatePoll(poll),
        async (pollId) => await this.localStorageService.removePoll(pollId, null),
      );
      await this.doLocalUpdates(
        pollAnswers,
        updatedPollAnswers,
        syncResponse.delete?.pollAnswers,
        syncResponse.assign?.pollAnswers,
        syncResponse.update?.pollAnswers,
        null,
        (answer) => translatePollAnswer(this.localStorageService, answer, 'id'),
        async (answer) => await this.localStorageService.addPollAnswer(answer),
        async (answer) => await this.localStorageService.updatePollAnswer(answer),
        async (answerId) => await this.localStorageService.removePollAnswer(answerId, null),
      );
      await this.doLocalUpdates(
        photoAlbums,
        updatedPhotoAlbums,
        syncResponse.delete?.photoAlbums,
        syncResponse.assign?.photoAlbums,
        syncResponse.update?.photoAlbums,
        null,
        (photoAlbum) => translatePhotoAlbum(this.localStorageService, photoAlbum, 'id'),
        async (photoAlbum) => await this.localStorageService.addPhotoAlbum(photoAlbum),
        async (photoAlbum) => await this.localStorageService.updatePhotoAlbum(photoAlbum),
        async (photoAlbumId) => await this.localStorageService.removePhotoAlbum(photoAlbumId, null),
      );
      await this.doLocalUpdates(
        chats,
        updatedChats,
        syncResponse.delete?.chatChannels,
        syncResponse.assign?.chatChannels,
        syncResponse.update?.chatChannels,
        null,
        (chat) => chat,
        async (chat) => await this.localStorageService.addChat(chat),
        async (chat) => await this.localStorageService.updateChat(chat),
        async (chatId) => await this.localStorageService.removeChat(chatId, null),
      );
      await this.doLocalUpdates(
        chatMessages,
        updatedChatMessages,
        syncResponse.delete?.chatMessages,
        syncResponse.assign?.chatMessages,
        syncResponse.update?.chatMessages,
        null,
        (chatMessage) => translateChatMessage(this.localStorageService, chatMessage, 'id'),
        async (chatMessage) => await this.localStorageService.addChatMessage(chatMessage),
        async (chatMessage) => await this.localStorageService.updateChatMessage(chatMessage),
        async (chatMessageId) => await this.localStorageService.removeChatMessage(chatMessageId, null),
      );
      frontSyncRequired = await this.syncFront(front, syncResponse.assignFront, syncResponse.front);

      this.accountService.updateAccountFromSync(syncResponse.user, syncResponse.badges || [], syncResponse.friendCode);
      if (frontState.repeat) {
        this._syncQueued.set(true);

        console.log('[SyncService] Synced to the server, but another sync is required...');
      } else {
        await this.localStorageService.finalizeSync(Date.parse(syncResponse.time));

        console.log('[SyncService] Sync complete');

        if (this.settingsService.settings().showSyncToast) {
          const syncFinished = this.syncFinished();
          if (syncFinished) {
            this.toastService.sendToast(syncFinished, 'alert-success');
          }
        }
      }
    } catch (e) {
      const syncFailed = this.syncFailed();
      if (syncFailed) {
        this.toastService.sendToast(syncFailed, 'alert-error');
      }
      throw e;
    } finally {
      this._syncInProgress.set(false);
      setTimeout(() => {
        if (this._syncQueued()) {
          this._syncQueued.set(false);
          this.localStorageService.markDirty();
          this.fullSync(recurse + 1);
        } else if (frontSyncRequired) {
          this.frontSync();
        }
      }, 50);
    }
  }

  private skipEmptyObject<T>(obj: T): T | undefined {
    for (const key in obj) {
      const value = obj[key];
      if (Array.isArray(value)) {
        if (value.length > 0) {
          return obj;
        }
      }
    }
    return undefined;
  }

  private getKnownAndUpdated<T extends Syncable>(
    known: T[],
    lastSyncTime: number,
    doServerUpdates: boolean,
  ): { known: bigint[]; updated: T[] } {
    return {
      known: known.filter((i) => !!i.remoteId).map((i) => i.remoteId!),
      updated: doServerUpdates ? known.filter((i) => Date.parse(i.updatedAt) >= lastSyncTime) : [],
    };
  }

  private getTranslatedItems<T extends Syncable>(
    frontState: { repeat: boolean },
    items: T[],
    translateLocalItem: (item: T) => T,
    deleteLocalItem: (id: bigint, remoteId: bigint | null) => void,
  ): T[] {
    const deletions: T[] = [];
    const translated = items.map((i) => {
      try {
        i = translateLocalItem({
          ...i
        });
      } catch (e) {
        if (e instanceof Error && 'ContinueSyncingAnyway' in e && e.ContinueSyncingAnyway === true) {
          if ('DeleteCurrentResource' in e && e.DeleteCurrentResource === true) {
            deletions.push(i);
          } else {
            frontState.repeat = true;
          }
          return;
        } else {
          throw e;
        }
      }
      if (i.remoteId) {
        i.id = i.remoteId;
      } else {
        i.id = 0n;
      }
      // @ts-ignore
      i.remoteId = undefined;
      return i;
    }).filter((i) => i !== undefined);
    for (const i of deletions) {
      deleteLocalItem(i.id, i.remoteId);
    }
    return translated;
  }

  private getDeletedItems(deletions: Deletion[], resourceType: string): bigint[] {
    return deletions
      .filter((d) => d.resourceType === resourceType)
      .map((d) => d.resourceId)
      .filter((id) => id !== null);
  }

  private async doLocalUpdates<T extends Syncable>(
    localKnown: T[],
    localUpdated: T[],
    remove: bigint[] | undefined,
    assign: bigint[] | undefined,
    update: T[] | undefined,
    selfReferenceField: string | null,
    translateRemoteItem: (item: T) => T,
    createLocal: (item: T) => Promise<void>,
    updateLocal: (item: T) => Promise<void>,
    removeLocal: (id: bigint) => Promise<void>,
  ) {
    if (assign) {
      let nextIndex = 0;
      for (const item of localUpdated) {
        if (!item.remoteId && assign.length > nextIndex) {
          const remoteId = assign[nextIndex];
          await updateLocal({
            ...item,
            remoteId,
          });
          nextIndex++;
        }
      }
    }

    if (update) {
      if (selfReferenceField) {
        const updateItems = update.filter((serverItem) => localKnown.some((l) => l.remoteId === serverItem.id));
        const createItems = update.filter((serverItem) => !localKnown.some((l) => l.remoteId === serverItem.id));

        await Promise.all(
          updateItems.map((serverItem) => {
            const oldLocalItem = localKnown.find((l) => l.remoteId === serverItem.id)!;
            const localItem = translateRemoteItem({
              ...serverItem,
              remoteId: serverItem.id,
              id: oldLocalItem.id,
            });
            return updateLocal(localItem);
          }),
        );

        let processed: bigint[] = [];
        while (true) {
          // @ts-ignore
          const currentItem = createItems.find((serverItem) => !processed.includes(serverItem.id) && (!serverItem[selfReferenceField] || processed.includes(serverItem[selfReferenceField]) || localKnown.some((l) => l.remoteId === serverItem[selfReferenceField])));
          if (currentItem) {
            const localItem = translateRemoteItem({
              ...currentItem,
              remoteId: currentItem.id,
              id: generateLocalId(),
            });
            await createLocal(localItem);
            processed.push(currentItem.id);
          } else {
            break;
          }
        }

        if (processed.length < createItems.length) {
          throw new Error('Could not process all items with self-references (' + selfReferenceField + '). There may be a circular reference.');
        }
      } else {
        await Promise.all(
          update.map((serverItem) => {
            const oldLocalItem = localKnown.find((l) => l.remoteId === serverItem.id);
            if (oldLocalItem) {
              const localItem = translateRemoteItem({
                ...serverItem,
                remoteId: serverItem.id,
                id: oldLocalItem.id,
              });
              return updateLocal(localItem);
            } else {
              const localItem = translateRemoteItem({
                ...serverItem,
                remoteId: serverItem.id,
                id: generateLocalId(),
              });
              return createLocal(localItem);
            }
          }),
        );
      }
    }

    if (remove) {
      await Promise.all(
        remove.map(async (remoteId) => {
          const localId = localKnown.find((l) => l.remoteId === remoteId);
          if (localId) {
            await removeLocal(localId.id);
          }
        }),
      );
    }
  }

  private async syncFront(
    localFront: FrontEntry[],
    assignedFront: FrontEntryId[],
    remoteFront: FrontEntry[],
  ): Promise<boolean> {
    let nextIndex = 0;
    for (const item of localFront) {
      if (!item.remoteId && assignedFront.length > nextIndex) {
        item.remoteId = assignedFront[nextIndex];
        await this.localStorageService.updateFrontEntry({
          ...item,
        });
        nextIndex++;
      }
    }

    localFront = this.localStorageService.front();

    let frontSyncRequired = false;
    for (let remoteEntry of remoteFront) {
      const localEntry = localFront.find((f) => f.remoteId === remoteEntry.id);
      remoteEntry = translateFrontEntry(this.localStorageService, {
        ...remoteEntry
      }, 'id');
      if (localEntry) {
        if (localEntry.endedAt && !remoteEntry.endedAt) {
          frontSyncRequired = true;
        } else {
          await this.localStorageService.updateFrontEntry({
            ...remoteEntry,
            remoteId: remoteEntry.id,
            id: localEntry.id,
          });
        }
      } else {
        await this.localStorageService.addFrontEntry({
          ...remoteEntry,
          remoteId: remoteEntry.id,
          id: generateLocalId(),
        });
      }
    }

    for (const localEntry of localFront) {
      if (localEntry.remoteId) {
        if (!remoteFront.find((f) => f.id === localEntry.remoteId)) {
          await this.localStorageService.removeFrontEntry(localEntry.id);
        }
      } else {
        frontSyncRequired = true;
      }
    }
    return frontSyncRequired;
  }
}
