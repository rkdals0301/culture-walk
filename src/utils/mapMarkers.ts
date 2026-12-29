import type { CultureMapCluster } from '@/types/culture';

interface CoordinateItem {
  lat: number;
  lng: number;
}

export interface CoordinateGroup<T extends CoordinateItem> {
  duplicateItems: T[];
  lat: number;
  lng: number;
  primaryItem: T;
}

export const groupItemsByCoordinate = <T extends CoordinateItem>(items: readonly T[]): CoordinateGroup<T>[] => {
  const groups = new Map<string, CoordinateGroup<T>>();

  items.forEach(item => {
    const key = `${item.lat.toFixed(6)}:${item.lng.toFixed(6)}`;
    const existing = groups.get(key);

    if (existing) {
      existing.duplicateItems.push(item);
      return;
    }

    groups.set(key, {
      lat: item.lat,
      lng: item.lng,
      primaryItem: item,
      duplicateItems: [item],
    });
  });

  return Array.from(groups.values());
};

// Keep the largest cluster's anchor stable. Moving it after a merge can
// create a second collision with an already placed button.
export const groupClusterButtons = (
  clusters: readonly CultureMapCluster[],
  project: (cluster: CultureMapCluster) => { x: number; y: number },
  spacing: number
) => {
  const groups: { x: number; y: number; cluster: CultureMapCluster; merged: boolean }[] = [];
  for (const cluster of [...clusters].sort((a,b) => b.count - a.count)) {
    const {x,y} = project(cluster);
    const nearby = groups.find(group => Math.abs(group.x-x) < spacing && Math.abs(group.y-y) < spacing);
    if (nearby) {
      nearby.cluster.count += cluster.count;
      nearby.merged = true;
    } else {
      groups.push({x,y,cluster:{...cluster},merged:false});
    }
  }
  return groups;
};
