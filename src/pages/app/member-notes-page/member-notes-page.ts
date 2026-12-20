import { Component, computed, inject, input, signal } from '@angular/core';
import { LocalStorageService } from '../../../services/LocalStorageService';
import { SyncService } from '../../../services/SyncService';
import { Member } from '../../../services/model/Member';
import { ToggleIconButton } from '../../../components/toggle-icon-button/toggle-icon-button';
import { CdkDrag, CdkDragDrop, CdkDropList, moveItemInArray } from '@angular/cdk/drag-drop';
import { truncateCurrentDate } from '../../../util/DateTruncate';
import { MarkdownBox } from '../../../components/markdown-box/markdown-box';
import { makeMemberNote, MemberNote, MemberNoteId } from '../../../services/model/MemberNote';
import { ErrorService } from '../../../services/ErrorService';
import { nullableField } from '../../../util/NullString';

@Component({
  selector: 'app-member-notes-page',
  imports: [ToggleIconButton, CdkDropList, CdkDrag, MarkdownBox],
  templateUrl: './member-notes-page.html',
})
export class MemberNotesPage {
  private readonly errorService = inject(ErrorService);
  private readonly localStorageService = inject(LocalStorageService);
  private readonly syncService = inject(SyncService);

  readonly member = input.required<Member>();

  protected readonly reorder = signal<boolean>(false);

  protected readonly notes = computed(() => {
    const member = this.member();
    let notes = this.localStorageService.memberNotes().filter((n) => n.memberId === member.id);
    notes = [...notes, makeMemberNote(member.id, 65535n, '')];
    return notes.sort((a, b) =>
      a.sort === b.sort ? a.text.localeCompare(b.text) : Number(a.sort - b.sort),
    );
  });

  protected toggleReorder() {
    this.reorder.update((b) => !b);
  }

  protected async checkNewNoteNeeded(noteId: MemberNoteId | null, newText: string) {
    await this.handleNoteChange(noteId, newText, false);
  }

  protected async noteChanged(noteId: MemberNoteId | null, newText: string) {
    await this.handleNoteChange(noteId, newText, true);
  }

  protected async handleNoteChange(noteId: MemberNoteId | null, newText: string, updateNote: boolean) {
    const note = this.notes().find((n) => n.id === noteId);
    if (!note) return;

    const text = nullableField(newText);
    const exists = this.localStorageService.memberNotes().some((n) => n.id === noteId);
    if (text) {
      if (exists) {
        if (updateNote) {
          await this.localStorageService.updateMemberNote({
            ...note,
            text,
            updatedAt: truncateCurrentDate(),
          });
        }
      } else {
        await this.localStorageService.addMemberNote({
          ...note,
          text,
          sort: BigInt(this.notes().length + 1),
          updatedAt: truncateCurrentDate(),
        });
      }
    } else if (exists) {
      await this.localStorageService.removeMemberNote(note.id, note.remoteId);

      const notes = this.notes().filter((n) => n.id !== noteId && n.text);
      await this.updateSort(notes);
    }
  }

  protected async reorderNotes(event: CdkDragDrop<any, any>) {
    const notes = this.notes();
    if (!notes) return;

    const updatedNotes = [...notes];
    moveItemInArray(updatedNotes, event.previousIndex, event.currentIndex);
    await this.updateSort(updatedNotes);
    try {
      await this.syncService.fullSync();
    } catch (e) {
      this.errorService.logError(e);
    }
  }

  async updateSort(array: MemberNote[]) {
    const now = truncateCurrentDate();
    for (let i = 0; i < array.length; i++) {
      const note = Object.assign({}, array[i]);
      note.sort = BigInt(i + 1);
      note.updatedAt = now;
      await this.localStorageService.updateMemberNote(note);
    }
  }
}
