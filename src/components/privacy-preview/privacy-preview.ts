import { Component, input } from '@angular/core';

@Component({
  selector: 'app-privacy-preview',
  imports: [],
  templateUrl: './privacy-preview.html',
})
export class PrivacyPreview {
  readonly privacyPreview = input.required<string>();
  readonly dynamicSize = input<boolean>(true);
}
