import type { NewCultureRow } from '@/db/schema';
import { calculateDistanceMeters } from '@/utils/geo';

/** The English and Korean services number the same festival differently, so they are paired by content. */
export interface EnglishMatchCandidate {
  sourceKey: string;
  title: string;
  startDate: string;
  endDate: string;
  lat: number;
  lng: number;
}

const MAX_MATCH_DISTANCE_METERS = 2_000;
const AMBIGUOUS_DISTANCE_METERS = 200;
const KOREAN_IN_BRACKETS = /\s*[([]([^()[\]]*[가-힣][^()[\]]*)[)\]]\s*/g;

const normalizeTitle = (value: string) => value.replace(/제?\s*\d+\s*(?:회|년)?/g, '').replace(/[^가-힣A-Za-z]/g, '');

/** KTO English titles usually end with the Korean name, as in "Boryeong Mud Festival (보령머드축제)". */
export const splitOfficialTitle = (title: string) => {
  const korean = Array.from(title.matchAll(KOREAN_IN_BRACKETS), match => match[1]).join(' ');
  return {
    english: title.replace(KOREAN_IN_BRACKETS, ' ').replace(/\s+/g, ' ').trim(),
    korean: normalizeTitle(korean),
  };
};

const isSameKoreanTitle = (left: string, right: string) =>
  left.length >= 4 && right.length >= 4 && (left.includes(right) || right.includes(left));

const toDay = (value: string | null | undefined) => (value ?? '').slice(0, 10);

/** A wrong pair would send a visitor to the wrong event, so anything ambiguous is left unmatched. */
export const matchOfficialEnglish = (
  officialRows: readonly NewCultureRow[],
  candidates: readonly EnglishMatchCandidate[]
) => {
  const matches = new Map<string, NewCultureRow>();
  for (const official of officialRows) {
    if (!official.title || typeof official.lat !== 'number' || typeof official.lng !== 'number') continue;
    const point = { lat: official.lat, lng: official.lng };
    const { korean } = splitOfficialTitle(official.title);
    const start = toDay(official.startDate);
    const end = toDay(official.endDate);

    const nearby = candidates
      .filter(candidate => !matches.has(candidate.sourceKey))
      .map(candidate => ({
        candidate,
        distance: calculateDistanceMeters(point, candidate),
        sameTitle: isSameKoreanTitle(korean, normalizeTitle(candidate.title)),
        sameDates: toDay(candidate.startDate) === start && toDay(candidate.endDate) === end,
        overlaps: toDay(candidate.startDate) <= end && toDay(candidate.endDate) >= start,
      }))
      .filter(({ distance, overlaps }) => overlaps && distance <= MAX_MATCH_DISTANCE_METERS)
      .sort((left, right) => left.distance - right.distance);

    const titled = nearby.filter(({ sameTitle }) => sameTitle);
    // A different Korean name in the title rules the pair out, whatever the dates say.
    const eligible = titled.length > 0 ? titled : korean ? [] : nearby.filter(({ sameDates }) => sameDates);
    if (!eligible[0]) continue;
    if (eligible[1] && eligible[1].distance - eligible[0].distance < AMBIGUOUS_DISTANCE_METERS) continue;
    matches.set(eligible[0].candidate.sourceKey, official);
  }
  return matches;
};
