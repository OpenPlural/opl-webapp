import { Component, computed } from '@angular/core';
import { NavPageContainer } from '../../../components/container/nav-page-container/nav-page-container';
import { TranslatePipe } from '@ngx-translate/core';
import { Badge } from '../../../components/badge/badge';
import { getBadgeById } from '../../../services/model/Badge';

@Component({
  selector: 'app-donate',
  imports: [NavPageContainer, TranslatePipe, Badge],
  templateUrl: './donate.html',
})
export class Donate {
  protected readonly donationBadge = computed(() => getBadgeById(1n)!);
}
