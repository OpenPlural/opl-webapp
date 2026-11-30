import { Component, ElementRef, input, output, viewChild } from '@angular/core';
import { CdkScrollable } from '@angular/cdk/scrolling';

@Component({
  selector: 'app-page-container',
  imports: [CdkScrollable],
  templateUrl: './page-container.html',
  styleUrl: './page-container.css',
})
export class PageContainer {
  readonly footer = input<boolean>(false);
  readonly fab = input<boolean>(false);
  readonly scrollable = input<boolean>(true);
  readonly fabAction = output();
  readonly clickBackground = output();

  private readonly container = viewChild.required<ElementRef<HTMLDivElement>>('container');

  public scrollToBottom() {
    try {
      const container = this.container().nativeElement;
      container.scrollTo(0, container.scrollHeight);
    } catch (e) {}
  }
}
