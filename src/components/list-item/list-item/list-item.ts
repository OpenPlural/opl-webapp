import { Component, computed, input, output } from '@angular/core';
import { toColor } from '../../../util/ColorConvert';
import { VerticalCenter } from '../../vertical-center/vertical-center';

@Component({
  selector: 'app-list-item',
  imports: [VerticalCenter],
  templateUrl: './list-item.html',
  styleUrl: './list-item.css',
})
export class ListItem {
  readonly color = input.required<bigint>();
  readonly containerClass = input<string>('');
  readonly buttonClass = input<string>('');
  readonly inactive = input<boolean>(false);
  readonly selectable = input<boolean>(false);
  readonly selected = input<boolean>(false);
  readonly selectionStatus = output<boolean>();
  readonly action = output();

  protected readonly cssColor = computed(() => toColor(this.color()));

  protected toggleSelection() {
    this.selectionStatus.emit(!this.selected());
  }
}
