import { generateLocalId } from '../../util/IdGenerator';
import { truncateCurrentDate } from '../../util/DateTruncate';

export type FolderId = bigint;

export const FOLDER_DELETION_TYPE = 'folder';

export interface Folder {
  id: FolderId;
  remoteId: FolderId | null;
  parentId: FolderId | null;
  sort: bigint;
  name: string;
  description: string | null;
  emoji: string | null;
  color: bigint;
  privacyPreview: string | null;
  createdAt: string;
  updatedAt: string;
}

export function makeFolder(name: string, parentId: FolderId | null, color: bigint): Folder {
  const currentDate = truncateCurrentDate();
  return {
    id: generateLocalId(),
    remoteId: null,
    sort: 0n,
    parentId,
    name,
    description: null,
    emoji: null,
    color,
    privacyPreview: null,
    createdAt: currentDate,
    updatedAt: currentDate
  };
}
