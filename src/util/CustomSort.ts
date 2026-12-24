import {Folder, FolderId} from '../services/model/Folder';

export function compareCustomSort(a: {sort: bigint; name: string}, b: {sort: bigint; name: string}): number {
  if (a.sort === b.sort) {
    return a.name.localeCompare(b.name);
  }
  return Number(a.sort - b.sort);
}

export function compareDates(a: string, b: string): number {
  return Date.parse(a) - Date.parse(b);
}

export function sortNestedFolders(folders: Folder[]): Folder[] {
  const idMap = new Map<FolderId, Folder>();
  for (const folder of folders) {
    idMap.set(folder.id, folder);
  }

  const pathCache = new Map<FolderId, Folder[]>();
  function getFolderPath(folder: Folder): Folder[] {
    const cachedPath = pathCache.get(folder.id);
    if (cachedPath) {
      return cachedPath;
    }

    const visited = new Set<FolderId>();
    const path: Folder[] = [];
    let current: Folder | undefined = folder;
    while (current) {
      if (visited.has(current.id)) {
        break;
      }
      visited.add(current.id);
      path.push(current);
      if (current.parentId) {
        current = idMap.get(current.parentId);
      } else {
        break;
      }
    }

    path.reverse();
    pathCache.set(folder.id, path);
    return path;
  }

  return [...folders].sort((a, b) => {
    const aPath = getFolderPath(a);
    const bPath = getFolderPath(b);
    const sharedPath = Math.min(aPath.length, bPath.length);
    for (let i = 0; i < sharedPath; i++) {
      const comparison = compareCustomSort(aPath[i], bPath[i]);
      if (comparison !== 0) {
        return comparison;
      }
    }
    return aPath.length - bPath.length;
  });
}
