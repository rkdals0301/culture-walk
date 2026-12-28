import { getFormattedCultureDetailLookupById, parseCultureId } from '@/server/cultureDetailSeo';
import { NO_STORE_CACHE_HEADERS } from '@/server/httpCache';
import { createCultureIcs, isCultureVisitDate } from '@/utils/cultureCalendar';

import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

const errorResponse = (error: string, status: number) =>
  NextResponse.json({ error }, { status, headers: NO_STORE_CACHE_HEADERS });

/**
 * iOS opens its "add to calendar" sheet for a text/calendar response, but not
 * reliably for a file generated in the page, so the file is served from here.
 */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = parseCultureId((await params).id);
  if (id === null) return errorResponse('유효하지 않은 ID 파라미터입니다.', 400);

  const searchParams = new URL(request.url).searchParams;
  const locale = searchParams.get('lang') === 'en' ? 'en' : 'ko';
  const lookup = await getFormattedCultureDetailLookupById(id, locale);
  if (lookup.status === 'unavailable') {
    return errorResponse('행사 정보가 아직 준비되지 않았습니다. 잠시 후 다시 시도해주세요.', 503);
  }
  if (lookup.status === 'not-found') return errorResponse('해당 문화를 찾을 수 없습니다.', 404);

  const visitDate = searchParams.get('date');
  if (!isCultureVisitDate(lookup.culture, visitDate)) {
    return errorResponse('행사 기간 안의 날짜를 선택해주세요.', 400);
  }

  return new Response(createCultureIcs(lookup.culture, visitDate, new Date(), locale), {
    headers: {
      ...NO_STORE_CACHE_HEADERS,
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': `inline; filename="culture-${id}.ics"`,
    },
  });
}
