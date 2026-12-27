import {Component, computed, effect, inject, signal} from '@angular/core';
import { PopupPageContainer } from '../../../components/container/popup-page-container/popup-page-container';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import { ActivatedRoute, Router } from '@angular/router';
import { WebService } from '../../../services/WebService';
import { ExtendedUserInfo } from '../../../services/model/User';
import { Pager } from '../../../components/pager/pager';
import { ToggleIconButton } from '../../../components/toggle-icon-button/toggle-icon-button';
import { VerticalCenter } from '../../../components/vertical-center/vertical-center';
import { ProfilePicture } from '../../../components/profile-picture/profile-picture';
import { TranslatePipe } from '@ngx-translate/core';
import { Member, MemberId } from '../../../services/model/Member';
import { MemberListItem } from '../../../components/list-item/member-list-item/member-list-item';
import { MemberFolderView } from '../../../components/member-folder-view/member-folder-view';
import { IconButton } from '../../../components/icon-button/icon-button';
import { Loading } from '../../../components/loading/loading';
import {MarkdownBox} from '../../../components/markdown-box/markdown-box';
import {forgetRememberedPath, getRememberedFriendPath} from '../../../util/RememberPath';
import {compareCustomSort} from '../../../util/CustomSort';
import { defaultSearchFlags, SearchFlags, SearchOptions } from '../../../components/search-options/search-options';
import { forgetRememberedSearch, getRememberedFriendSearch, rememberFriendSearch } from '../../../util/RememberSearch';
import { getRememberedFriendUserInfo, rememberFriendUserInfo } from '../../../util/RememberFriend';
import { getBadgeById } from '../../../services/model/Badge';
import { Badge } from '../../../components/badge/badge';
import { openDialog } from '../../../util/CommonFunctions';

@Component({
  selector: 'app-friend-page',
  imports: [
    PopupPageContainer,
    Pager,
    ToggleIconButton,
    VerticalCenter,
    ProfilePicture,
    TranslatePipe,
    MemberListItem,
    MemberFolderView,
    IconButton,
    Loading,
    MarkdownBox,
    SearchOptions,
    Badge,
  ],
  templateUrl: './friend-page.html',
})
export class FriendPage {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly webService = inject(WebService);

  protected readonly user = signal<ExtendedUserInfo | null>(null);
  protected readonly selectedTab = signal<'account' | 'members'>('account');
  protected readonly searchQuery = signal<string | null>(null);
  protected readonly searchFlags = signal<SearchFlags>(defaultSearchFlags());

  protected readonly members = computed(() => this.user()?.members?.filter((m) => !m.custom) || []);
  protected readonly fronters = computed(() => {
    const user = this.user();
    if (!user || !user.members || !user.front) return [];

    return user.front.map((f) => {
      const member = user.members!.find((m) => m.id === f.member);
      return {
        ...f,
        sort: member?.sort || 0n,
        name: member?.name || '',
      };
    }).sort(compareCustomSort);
  });
  protected readonly badges = computed(() => {
    const user = this.user();
    if (!user) return [];

    return user.badges?.map((id) => {
      const badgeInfo = getBadgeById(id);
      if (!badgeInfo) return null;

      return badgeInfo;
    }).filter((b) => b !== null) || []
  });

  readonly id = toSignal(
    this.route.paramMap.pipe(
      map((params) => {
        const id = params.get('id');
        return id ? BigInt(id) : null;
      }),
    ),
    { initialValue: null },
  );

  constructor() {
    const userInfoLoaded = (user: ExtendedUserInfo) => {
      const rememberedPath = getRememberedFriendPath(user.user.id);
      const rememberedSearch = getRememberedFriendSearch(user.user.id);
      if (rememberedPath !== null || rememberedSearch !== null) {
        this.selectedTab.set('members');
      }
      if (rememberedSearch) {
        this.searchQuery.set(rememberedSearch.query);
        if (rememberedSearch.flags) {
          this.searchFlags.set(rememberedSearch.flags);
        }
      }
      this.user.set(user);
      rememberFriendUserInfo(user);
    };

    effect(() => {
      const id = this.id();
      if (id) {
        const rememberedUserInfo = getRememberedFriendUserInfo(id);
        if (rememberedUserInfo) {
          userInfoLoaded(rememberedUserInfo);
        } else {
          this.webService.getUser(id).then((user) => userInfoLoaded(user));
        }
      } else {
        this.user.set(null);
      }
    });
  }

  protected updateSearch() {
    const id = this.id();
    if (id) {
      rememberFriendSearch(id, this.searchQuery(), this.searchFlags());
    }
  }

  protected toggleShowArchived() {
    this.searchFlags.update(flags => ({
      ...flags,
      archived: !flags.archived,
    }));
    this.updateSearch();
  }

  protected gotoTab(tab: 'account' | 'members') {
    forgetRememberedPath();
    forgetRememberedSearch();
    this.selectedTab.set(tab);
  }

  protected findMember(user: ExtendedUserInfo, memberId: MemberId): Member | undefined {
    return user.members?.find((member) => member.id === memberId);
  }

  protected gotoMemberPage(memberId: MemberId) {
    this.router.navigate(['app', 'friend', this.id(), 'member', memberId]);
  }

  protected gotoFriendSettings() {
    this.router.navigate(['app', 'friend', this.id(), 'settings']);
  }

  protected readonly openDialog = openDialog;
}
