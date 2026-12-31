import {inject, Injectable} from '@angular/core';
import {nullableField} from '../util/NullString';
import {toColorInt} from '../util/ColorConvert';
import {WebService} from './WebService';
import { CUSTOM_FIELD_DATA_TYPE_DATE, CUSTOM_FIELD_DATA_TYPE_DATETIME, CUSTOM_FIELD_DATA_TYPE_TEXT} from './model/Field';
import { truncateDate } from '../util/DateTruncate';
import { POLL_VALIDITY_PERIOD } from './model/Poll';

@Injectable({ providedIn: 'root' })
export class ImportService {
  private readonly webService = inject(WebService);

  async importFromOpenPlural(input: string, flags: ImportFlags) {
    const obj = JSON.parse(input);

    let privacy: any[] | null = null;
    if (flags.privacyBuckets && 'privacy' in obj) {
      privacy = obj.privacy;
    }

    let fields: any[] | null = null;
    if (flags.customFields && 'fields' in obj) {
      fields = obj.fields;
    }

    let folders: any[] | null = null;
    if (flags.folders && 'folders' in obj) {
      folders = obj.folders;
    }

    let members: any[] | null = null;
    let gallery: any[] | null = null;
    if (flags.members && 'members' in obj) {
      members = obj.members;
      if ('gallery' in obj) {
        gallery = obj.gallery;
      }
    }

    let polls: any[] | null = null;
    if (flags.polls && 'polls' in obj) {
      polls = obj.polls;
    }

    let user: any | null = null;
    if (flags.userProfile && 'user' in obj) {
      user = obj.user;
    }

    await this.webService.import({
      privacy,
      fields,
      folders,
      members,
      polls,
      gallery,
      user,
      cdn: obj.cdn || null,
      truncate: flags.truncate,
    });
  }

  async importFromBerryTree(input: string, flags: ImportFlags) {
    const obj = JSON.parse(input);

    let fields: any[] | null = null;

    let folders: any[] | null = null;
    if (flags.folders && 'folders' in obj) {
      folders = obj.folders.map((folder: any) => ({
        id: folder.id,
        parentId: folder.parent_id || null,
        name: folder.name,
        description: nullableField(folder.description),
        emoji: nullableField(folder.emoji),
        color: toColorInt(folder.color),
        sort: 0n,
        privacy: []
      }));
    }

    let members: any[] | null = null;
    let gallery: any[] | null = null;
    if (flags.members && 'members' in obj) {
      members = obj.members.map((member: any) => {
        let fieldValues: any = {};
        if (flags.customFields) {
          const memberFields = member.custom_fields || [];
          fields = fields || [];

          for (const field of memberFields) {
            if (field.type === 'block' && field.value.length > 0 && field.value[0].type === 'gallery') {
              const galleryField = field.value[0];
              gallery = gallery || [];
              gallery.push({
                memberId: member.id,
                sort: 0n,
                name: field.label,
                description: null,
                photoUrls: galleryField.uris,
                privacy: [],
              });
            } else {
              const id: string = field.label.toLowerCase();
              let dataType: string;
              if (field.type === 'date') {
                dataType = CUSTOM_FIELD_DATA_TYPE_DATE;
              } else {
                dataType = CUSTOM_FIELD_DATA_TYPE_TEXT;
              }
              if (!fields.some((f: any) => f.id === id)) {
                fields.push({
                  id,
                  sort: 0n,
                  name: field.label,
                  dataType,
                  config: null,
                  privacy: [],
                });
              }

              switch (field.type) {
                case 'date':
                  fieldValues[id] = Date.parse(field.value).toString();
                  break;
                case 'block':
                  const text = field.value.map((o: any) => o.text) as string[];
                  fieldValues[id] = text.join('\n');
                  break;
                case 'markdown':
                  fieldValues[id] = field.value;
                  break;
              }
            }
          }
        }

        let folders = [];
        if (flags.folders) {
          if ('folder_ids' in member && Array.isArray(member.folder_ids)) {
            folders = member.folder_ids.map((id: any) => id);
          } else if ('folder_id' in member && member.folder_id) {
            folders = [member.folder_id];
          }
        }

        for (const fieldName of Object.keys(fieldValues)) {
          const fieldValue = nullableField(fieldValues[fieldName]);
          if (fieldValue === null) {
            delete fieldValues[fieldName];
          }
        }

        return {
          id: member.id,
          pkId: member.external_source === 'pluralkit' ? nullableField(member.external_id) : null,
          name: member.name,
          pronouns: nullableField(member.pronouns),
          avatar: nullableField(member.avatar),
          description: nullableField(member.description),
          color: toColorInt(member.color),
          archived: member.archived || false,
          custom: false,
          sort: 0n,
          folders,
          fields: fieldValues,
          privacy: [],
        };
      });
    }
    if (flags.customFront && 'custom_statuses' in obj) {
      members = members || [];
      members.push(...obj.custom_statuses.map((status: any) => ({
        id: status.id,
        name: status.name,
        pronouns: null,
        avatar: nullableField(status.image_url),
        description: nullableField(status.description),
        color: toColorInt(status.color),
        archived: false,
        custom: true,
        sort: 0n,
        folders: [],
        fields: {},
        privacy: [],
      })));
    }

    let privacy: any[] | null = null;
    if (flags.privacyBuckets && 'privacy_buckets' in obj) {
      privacy = obj.privacy_buckets.map((bucket: any) => {
        if (flags.members && 'member_ids' in bucket) {
          const member = members?.find((m) => m.id === bucket.member_ids[0]);
          if (member) {
            member.privacy.push(bucket.id);
          }
        }

        return {
          id: bucket.id,
          sort: 0n,
          name: bucket.name,
          description: null,
          emoji: null,
          color: toColorInt(bucket.color),
        };
      });
    }

    let polls: any[] | null = null;
    if (flags.polls && 'polls' in obj) {
      polls = obj.polls.map((poll: any) => {
        const options: any[] = poll.options || [];

        return {
          name: poll.question,
          description: null,
          allowAbstain: false,
          allowVeto: false,
          openUntil: truncateDate(new Date(Date.parse(poll.created_at) + POLL_VALIDITY_PERIOD)),
          customOptions: options.length > 0 ? options.map((o: any) => o.text) : null,
          answers: options.flatMap((o: any) => o.votes.map((v: any) => {
            const answer = options.findIndex(opt => opt.text === o.text);
            return {
              memberId: v,
              answer,
              comment: null,
            };
          })) || [],
        };
      });
    }

    let user = null;
    if (flags.userProfile && 'system' in obj && 'user_settings' in obj) {
      user = {
        name: obj.system.username,
        email: obj.system.email,
        avatar: obj.user_settings.system_avatar,
        description: obj.user_settings.system_description,
        color: 16777215,
        system: true,
      };
    }

    await this.webService.import({
      privacy,
      fields,
      folders,
      members,
      polls,
      gallery,
      user,
      cdn: null,
      truncate: flags.truncate,
    });
  }

  async importFromSimplyPlural(input: string, flags: ImportFlags) {
    const obj = JSON.parse(input);

    let privacy: any[] | null = null;
    if (flags.privacyBuckets && 'privacyBuckets' in obj) {
      privacy = await this.importPrivacyBuckets(obj.privacyBuckets);
    }

    let fields: any[] | null = null;
    if (flags.customFields && 'customFields' in obj) {
      fields = await this.importCustomFields(obj.customFields);
    }

    let folders: any[] | null = null;
    if (flags.folders && 'groups' in obj) {
      folders = await this.importFolders(obj.groups);
    }

    let members: any[] | null = null;
    if (flags.members && 'members' in obj && 'groups' in obj) {
      members = await this.importMembers(obj.members, obj.groups, flags);
    }

    if (flags.customFront && 'frontStatuses' in obj) {
      const customFront = await this.importCustomFront(obj.frontStatuses);

      if (members) {
        members.push(...customFront);
      } else {
        members = customFront;
      }
    }

    let polls: any[] | null = null;
    if (flags.polls && 'polls' in obj) {
      polls = await this.importPolls(obj.polls);
    }

    let user: any | null = null;
    if (flags.userProfile && 'users' in obj) {
      if (Array.isArray(obj.users) && obj.users.length === 1) {
        const userObj = obj.users[0];
        user = {
          avatar: nullableField(userObj.avatarUrl),
          description: nullableField(userObj.desc),
          color: toColorInt(userObj.color),
          system: 'isAsystem' in userObj && typeof userObj.isAsystem === "boolean" && userObj.isAsystem,
        };
      }
    }

    await this.webService.import({
      privacy,
      fields,
      folders,
      members,
      polls,
      user,
      cdn: null,
      truncate: flags.truncate,
    });
  }

  private async importPrivacyBuckets(privacyBuckets: any[]): Promise<any[]> {
    const newBuckets: any[] = [];
    for (const bucket of privacyBuckets) {
      newBuckets.push({
        id: bucket._id,
        sort: bucket.rank,
        name: bucket.name,
        description: nullableField(bucket.desc),
        emoji: nullableField(bucket.icon),
        color: toColorInt(bucket.color),
      });
    }
    newBuckets.sort((a, b) => a.sort.toString().localeCompare(b.sort.toString()));
    for (let i = 0; i < newBuckets.length; i++) {
      newBuckets[i].sort = BigInt(i);
    }
    return newBuckets;
  }

  private async importCustomFields(customFields: any[]): Promise<any[]> {
    const newFields: any[] = [];
    for (const customField of customFields) {
      let dataType;
      if (customField.type === 6 || customField.type === 6n) {
        dataType = CUSTOM_FIELD_DATA_TYPE_DATETIME;
      } else {
        dataType = CUSTOM_FIELD_DATA_TYPE_TEXT;
      }
      newFields.push({
        id: customField._id,
        sort: customField.order,
        name: customField.name,
        dataType,
        privacy: customField.buckets || [],
      });
    }
    newFields.sort((a, b) => a.sort.toString().localeCompare(b.sort.toString()));
    for (let i = 0; i < newFields.length; i++) {
      newFields[i].sort = BigInt(i);
    }
    return newFields;
  }

  private async importFolders(groups: any[]): Promise<any[]> {
    const newFolders: any[] = [];
    for (const group of groups) {
      newFolders.push({
        id: group._id,
        parentId: group.parent,
        name: group.name,
        description: nullableField(group.desc),
        emoji: nullableField(group.emoji),
        color: toColorInt(group.color),
        sort: 0n,
        privacy: group.buckets || [],
      });
    }
    return newFolders;
  }

  private async importMembers(members: any[], groups: any[], flags: ImportFlags): Promise<any[]> {
    const newMembers: any[] = [];
    for (const member of members) {
      let folders: any[] = [];
      if (flags.folders) {
        folders = groups.filter((group: any) => group.members.includes(member._id)).map((group: any) => group._id);
      }
      let fields: any = {};
      if (flags.customFields) {
        const info = member.info;
        if (info) {
          for (const fieldId of Object.keys(info)) {
            const value = info[fieldId].trim();
            if (value.length > 0) {
              fields[fieldId] = value;
            }
          }
        }
      }

      let archived = member.archived;
      if (archived === null || archived === undefined) {
        archived = false;
      }

      newMembers.push({
        id: member._id,
        pkId: nullableField(member.pkId),
        name: member.name,
        pronouns: nullableField(member.pronouns),
        avatar: nullableField(member.avatarUrl),
        description: nullableField(member.desc),
        color: toColorInt(member.color),
        archived,
        custom: false,
        sort: 0n,
        folders,
        fields,
        privacy: member.buckets || [],
      });
    }
    return newMembers;
  }

  private async importCustomFront(frontStatuses: any[]): Promise<any[]> {
    const newMembers: any[] = [];
    for (const frontStatus of frontStatuses) {
      newMembers.push({
        id: frontStatus._id,
        name: frontStatus.name,
        pronouns: null,
        avatar: nullableField(frontStatus.avatarUrl),
        description: nullableField(frontStatus.desc),
        color: toColorInt(frontStatus.color),
        archived: false,
        custom: true,
        sort: 0n,
        folders: [],
        fields: {},
        privacy: frontStatus.buckets || [],
      });
    }
    return newMembers;
  }

  private async importPolls(polls: any[]): Promise<any[]> {
    const newPolls: any[] = [];
    for (const poll of polls) {
      let importPoll: any = {
        name: poll.name,
        description: nullableField(poll.desc),
        openUntil: truncateDate(new Date(poll.endTime)),
      };
      if (poll.custom) {
        const options: string[] = poll.options.map((option: any) => option.name);
        importPoll = {
          ...importPoll,
          allowAbstain: false,
          allowVeto: false,
          customOptions: options,
          answers: poll.votes.map((vote: any) => ({
            memberId: vote.id,
            answer: options.findIndex(opt => opt === vote.vote),
            comment: nullableField(vote.comment),
          })).filter((vote: any) => vote.answer !== -1),
        };
      } else {
        importPoll = {
          ...importPoll,
          allowAbstain: poll.allowAbstain,
          allowVeto: poll.allowVeto,
          customOptions: null,
          answers: poll.votes.map((vote: any) => {
            let answer: number;
            switch (vote.vote) {
              case 'yes':
                answer = 0;
                break;
              case 'no':
                answer = 1;
                break;
              case 'veto':
                answer = 2;
                break;
              case 'abstain':
                answer = 3;
                break;
              default:
                answer = -1;
            }
            return {
              memberId: vote.id,
              answer,
              comment: nullableField(vote.comment),
            };
          }).filter((vote: any) => vote.answer !== -1),
        };
      }
    }
    return newPolls;
  }
}

export interface ImportFlags {
  folders: boolean;
  members: boolean;
  customFront: boolean;
  customFields: boolean;
  polls: boolean;
  privacyBuckets: boolean;
  userProfile: boolean;
  truncate: boolean;
}
