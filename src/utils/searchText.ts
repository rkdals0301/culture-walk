/** The form search queries and event text are compared in. */
export const normalizeSearchText = (value: string | null | undefined) =>
  value?.normalize('NFKC').trim().toLocaleLowerCase('ko-KR') ?? '';
