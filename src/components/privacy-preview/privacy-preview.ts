import { Component, computed, inject, input } from '@angular/core';
import { SettingsService } from '../../services/SettingsService';

@Component({
  selector: 'app-privacy-preview',
  imports: [],
  templateUrl: './privacy-preview.html',
})
export class PrivacyPreview {
  private readonly settingsService = inject(SettingsService);

  readonly privacyPreview = input.required<string>();
  readonly dynamicSize = input<boolean>(true);

  protected readonly show = computed(() => this.settingsService.settings().showPrivacyPreviews);
}
