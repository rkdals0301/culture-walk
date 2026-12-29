import assert from 'node:assert/strict';
import test from 'node:test';
import { groupClusterButtons } from '../src/utils/mapMarkers';

test('overlapping map buttons combine counts without mutating cached clusters and split on zoom', () => {
  const clusters = [1, 8, 4].map((count,i) => ({id:String(i), count, lat:0, lng:40*i}));
  const groups = groupClusterButtons(clusters, c => ({x:c.lng, y:c.lat}),60);
  assert.equal(groups.length,1);
  assert.equal(groups[0].merged,true);
  assert.deepEqual(groups[0].cluster,{...clusters[1],count:13});
  const zoomed=groupClusterButtons(clusters,c=>({x:c.lng*2,y:c.lat}),60);
  assert.deepEqual(zoomed.map(g=>g.cluster.count),[8,4,1]);
  assert.ok(zoomed.every(g=>!g.merged));
});
