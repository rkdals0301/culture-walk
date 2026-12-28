import { getCultureTone } from '@/utils/cultureCategory';

import type { Locale } from './locale';

const INITIALS = ['g', 'kk', 'n', 'd', 'tt', 'r', 'm', 'b', 'pp', 's', 'ss', '', 'j', 'jj', 'ch', 'k', 't', 'p', 'h'];
const VOWELS = [
  'a',
  'ae',
  'ya',
  'yae',
  'eo',
  'e',
  'yeo',
  'ye',
  'o',
  'wa',
  'wae',
  'oe',
  'yo',
  'u',
  'wo',
  'we',
  'wi',
  'yu',
  'eu',
  'ui',
  'i',
];
const FINALS = [
  '',
  'k',
  'k',
  'k',
  'n',
  'n',
  'n',
  't',
  'l',
  'k',
  'm',
  'l',
  'l',
  'l',
  'p',
  'l',
  'm',
  'p',
  'p',
  't',
  't',
  'ng',
  't',
  't',
  'k',
  't',
  'p',
  't',
];
/** Finals that move to the next syllable when it starts with a vowel. */
const LIAISONS: Record<number, string> = { 1: 'g', 4: 'n', 7: 'd', 8: 'r', 16: 'm', 17: 'b', 19: 's', 22: 'j' };
const NASALS: Record<string, string> = { k: 'ng', t: 'n', p: 'm' };

const HANGUL_BASE = 0xac00;
const INITIAL_NONE = 11;

/** Revised Romanization with the sound changes that occur in place names. */
export const romanizeKorean = (value: string) => {
  const syllables = Array.from(value).map(character => {
    const code = character.charCodeAt(0) - HANGUL_BASE;
    if (code < 0 || code > 11171) return { character };
    return { initial: Math.floor(code / 588), vowel: Math.floor((code % 588) / 28), final: code % 28 };
  });

  let result = '';
  let carriedInitial: string | null = null;
  syllables.forEach((syllable, index) => {
    if (syllable.character !== undefined) {
      result += syllable.character;
      carriedInitial = null;
      return;
    }

    result += (carriedInitial ?? INITIALS[syllable.initial]) + VOWELS[syllable.vowel];
    carriedInitial = null;

    const next = syllables[index + 1];
    let final = FINALS[syllable.final];
    if (next && next.character === undefined && final) {
      const nextInitial = INITIALS[next.initial];
      if (next.initial === INITIAL_NONE && LIAISONS[syllable.final]) {
        carriedInitial = LIAISONS[syllable.final];
        final = '';
      } else if (nextInitial === 'r') {
        if (final === 'l' || final === 'n') {
          final = 'l';
          carriedInitial = 'l';
        } else {
          final = NASALS[final] ?? final;
          carriedInitial = 'n';
        }
      } else if ((nextInitial === 'n' || nextInitial === 'm') && NASALS[final]) {
        final = NASALS[final];
      } else if (final === 'l' && nextInitial === 'n') {
        carriedInitial = 'l';
      }
    }
    result += final;
  });

  return result.charAt(0).toUpperCase() + result.slice(1);
};

const PROVINCE_NAMES: Record<string, string> = {
  서울: 'Seoul',
  부산: 'Busan',
  대구: 'Daegu',
  인천: 'Incheon',
  광주: 'Gwangju',
  대전: 'Daejeon',
  울산: 'Ulsan',
  세종: 'Sejong',
  경기: 'Gyeonggi',
  강원: 'Gangwon',
  충북: 'Chungbuk',
  충남: 'Chungnam',
  전북: 'Jeonbuk',
  전남: 'Jeonnam',
  '광주·전남': 'Gwangju & Jeonnam',
  경북: 'Gyeongbuk',
  경남: 'Gyeongnam',
  제주: 'Jeju',
};
const DISTRICT_SUFFIXES: Record<string, string> = { 시: 'si', 군: 'gun', 구: 'gu' };

const translateDistrict = (name: string) => {
  const suffix = DISTRICT_SUFFIXES[name.slice(-1)];
  if (!suffix || name.length < 2) return romanizeKorean(name);
  const stem = romanizeKorean(name.slice(0, -1));
  return suffix === 'si' ? stem : `${stem}-${suffix}`;
};

/** "강원 화천군" becomes "Hwacheon-gun, Gangwon". */
export const formatRegionName = (region: string, locale: Locale) => {
  if (locale !== 'en') return region;
  const [province = '', ...districts] = region.trim().split(/\s+/);
  return [...districts.reverse().map(translateDistrict), PROVINCE_NAMES[province] ?? romanizeKorean(province)]
    .filter(Boolean)
    .join(', ');
};

const CLASSIFICATION_NAMES = {
  education: 'Class',
  exhibition: 'Exhibition',
  performance: 'Performance',
  festival: 'Festival',
  other: 'Event',
} as const;

export const formatClassification = (classification: string | null | undefined, locale: Locale) =>
  locale === 'en' ? CLASSIFICATION_NAMES[getCultureTone(classification)] : classification || '문화행사';
