import { AfterViewInit, Component, computed, ElementRef, input, model, output, signal, ViewChild} from '@angular/core';
import {parseMarkdown} from '../../util/Markdown';

@Component({
  selector: 'app-markdown-box',
  imports: [],
  templateUrl: './markdown-box.html',
  styleUrl: './markdown-box.css',
})
export class MarkdownBox implements AfterViewInit {
  readonly textareaName = input.required<string>();
  readonly editable = input.required<boolean>();
  readonly useTextarea = input<boolean>(true);
  readonly markdown = model.required<string>();
  readonly finalizeEditing = output<string>();

  protected readonly editing = signal<boolean>(false);

  protected readonly htmlText = computed(() => {
    const markdown = this.markdown();
    return parseMarkdown(markdown);
  });

  @ViewChild('markdownEditor') set textarea(ref: ElementRef) {
    if (ref) {
      ref.nativeElement.focus();
    }
  }

  ngAfterViewInit() {
    for (const div of document.getElementsByClassName("markdown")) {
      this.replaceMarkdownComponents(div);
    }
  }

  private replaceMarkdownComponents(element: Element) {
    if (element.tagName === 'A' && element.hasAttribute('href')) {
      element.setAttribute('target', '_blank');
      element.setAttribute('rel', 'noreferrer');
    }

    for (const child of Array.from(element.children)) {
      this.replaceMarkdownComponents(child);
    }
  }

  protected inputChanged(event: Event) {
    const input = event.target as HTMLInputElement;
    this.markdown.set(input.value);
  }

  protected markdownClick(event: PointerEvent) {
    const target = event.target as HTMLElement;
    if (target.classList.contains('censored') && !target.hasAttribute("data-uncensored")) {
      target.setAttribute("data-uncensored", "true");
    } else {
      this.startEditing();
    }
  }

  protected startEditing() {
    if (!this.editable()) {
      return;
    }
    this.editing.set(true);
  }

  protected stopEditing() {
    this.editing.set(false);
    this.finalizeEditing.emit(this.markdown());
  }
}
