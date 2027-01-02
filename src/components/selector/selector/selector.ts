import { Component, input, output } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { ToggleIconButton } from '../../toggle-icon-button/toggle-icon-button';
import { IconButton } from '../../icon-button/icon-button';

@Component({
  selector: 'app-selector',
  imports: [TranslatePipe, ToggleIconButton, IconButton],
  templateUrl: './selector.html',
})
export class Selector {
  readonly dialogId = input.required<string>();
  readonly title = input.required<string>();
  readonly canSubmit = input<boolean>(true);
  readonly submitSelection = output();
  readonly forceClose = output();

  protected submitForm(event: SubmitEvent) {
    event.preventDefault();
    this.submitSelection.emit();
    const form = event.target as HTMLFormElement;
    form.reset();
  }
}
