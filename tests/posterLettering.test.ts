import assert from 'node:assert/strict';
import test from 'node:test';

import { formatCulturePeriodLabel } from '../src/utils/culturePeriodLabel';
import { getPosterLines } from '../src/utils/posterLettering';

const getHeight = (lines: ReturnType<typeof getPosterLines>) => lines.reduce((total, line) => total + line.size, 0);

test('짧은 행사명은 단어마다 한 줄씩 크게 쓴다', () => {
  const lines = getPosterLines('간절곶 해맞이', { maxHeight: 100 });
  assert.deepEqual(lines.map(line => line.text), ['간절곶', '해맞이']);
  assert.ok(lines.every(line => line.size > 25));
});

test('긴 행사명도 단어를 빠뜨리지 않고 포스터 높이 안에 들어간다', () => {
  const titles = [
    '정미년 해맞이 행사 with 주문진 도깨비 불꽃 축제',
    'MATERIALISM｜비야케 잉겔스 그룹 기획 전시',
    '가 나 다 라 마 바 사 아 자 차 카 타 파 하 거 너 더 러 머 버 서 어 저 처 커 터 퍼 허',
    '띄어쓰기없이아주길게이어진행사이름입니다정말로길어요',
  ];
  for (const title of titles) {
    const lines = getPosterLines(title, { maxHeight: 100 });
    assert.equal(lines.map(line => line.text).join(' '), title);
    assert.ok(getHeight(lines) <= 100, title);
  }
});

test('빈 행사명은 글자를 만들지 않는다', () => {
  assert.deepEqual(getPosterLines('  ', { maxHeight: 100 }), []);
});

test('일정은 지금 필요한 날짜만 짧게 쓴다', () => {
  const now = new Date('2026-12-29T03:00:00.000Z');
  const format = (start: string, end: string) => formatCulturePeriodLabel(start, end, now);

  assert.equal(format('2026-12-11', '2027-01-10'), '내년 1월 10일까지');
  assert.equal(format('2026-12-11', '2026-12-31'), '12월 31일까지');
  assert.equal(format('2026-12-31', '2027-01-01'), '12월 31일부터');
  assert.equal(format('2027-01-01', '2027-01-01'), '내년 1월 1일 하루');
  assert.equal(format('2099-09-01', '2099-09-30'), '2099년 9월 1일부터');
  assert.equal(format('2026-12-01', '2026-12-20'), '12월 20일 종료');
  assert.equal(format('bad', '2026-12-20'), null);
});
