import { Component, computed, input, output, signal } from '@angular/core';
import { Folder, FolderId } from '../../services/model/Folder';
import { FolderListItem } from '../list-item/folder-list-item/folder-list-item';
import { compareCustomSort } from '../../util/CustomSort';

@Component({
  selector: 'app-folder-tree',
  imports: [FolderListItem],
  templateUrl: './folder-tree.html',
})
export class FolderTree {
  readonly folder = input.required<Folder>();
  readonly folders = input.required<Folder[]>();
  readonly selected = input<FolderId[]>([]);
  readonly selector = input<boolean>(true);
  readonly toggleSelected = output<FolderId>();

  protected readonly children = computed(() => {
    const folder = this.folder();
    const folders = [...this.folders().filter((f) => f.parentId === folder.id)];
    return folders.sort((a, b) => compareCustomSort(a, b));
  });
  protected readonly currentSelected = computed(() => this.selected().includes(this.folder().id));

  protected readonly expanded = signal<boolean>(true);
}
