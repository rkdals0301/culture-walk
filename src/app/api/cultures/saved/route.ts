import { getRuntimeDeps } from '@/server/cloudflare';
import { NO_STORE_CACHE_HEADERS } from '@/server/httpCache';
import { getCulturePublicListSnapshot } from '@/services/cultureList';
import { toCultureListItemDtos } from '@/services/culturePublicDto';
import { MAX_SAVED_CULTURES } from '@/utils/savedCultures';

import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

/** Current list data for events saved on the device. Events missing from the public list are omitted. */
export async function GET(request: Request) {
  const rawIds = (new URL(request.url).searchParams.get('ids') ?? '').split(',');
  if (rawIds.length > MAX_SAVED_CULTURES || !rawIds.every(id => /^[1-9]\d{0,14}$/.test(id))) {
    return NextResponse.json(
      { error: '유효하지 않은 행사 ID 목록입니다.' },
      { status: 400, headers: NO_STORE_CACHE_HEADERS }
    );
  }

  const snapshot = await getCulturePublicListSnapshot(await getRuntimeDeps());
  if (!snapshot) {
    return NextResponse.json(
      { error: '문화 목록이 아직 준비되지 않았습니다. 잠시 후 다시 시도해주세요.' },
      { status: 503, headers: NO_STORE_CACHE_HEADERS }
    );
  }

  const ids = new Set(rawIds.map(Number));
  return NextResponse.json(
    { items: toCultureListItemDtos(snapshot.items.filter(item => ids.has(item.id))) },
    { headers: NO_STORE_CACHE_HEADERS }
  );
}
