export interface PosterLine {
  text: string;
  /** Font size as a percentage of the poster width (cqw). */
  size: number;
}

interface PosterLetteringOptions {
  /** Height the lettering may take, as a percentage of the poster width. */
  maxHeight: number;
  maxSize?: number;
}

const POSTER_LINE_WIDTH = 86;
const DEFAULT_MAX_SIZE = 46;
const MAX_LINE_UNITS = 16;

/** Approximate advance width in em. Hangul fills the square; Latin letters and digits are narrower. */
const getCharacterUnits = (character: string) => {
  if (/\s/.test(character)) return 0.3;
  if (/[.,·:;'’"“”()[\]!|]/.test(character)) return 0.4;
  if (/[\u0020-\u024f]/.test(character)) return 0.72;
  return 1;
};

const getTextUnits = (text: string) =>
  Array.from(text).reduce((total, character) => total + getCharacterUnits(character), 0);

const wrapWords = (words: string[], maxUnits: number) =>
  words.reduce<string[]>((lines, word) => {
    const previous = lines[lines.length - 1];
    if (previous !== undefined && getTextUnits(`${previous} ${word}`) <= maxUnits) {
      lines[lines.length - 1] = `${previous} ${word}`;
    } else {
      lines.push(word);
    }
    return lines;
  }, []);

/**
 * Sets an event title as poster lettering: each line is sized to fill the
 * width, and words are only joined when the title would run too tall.
 */
export const getPosterLines = (
  title: string,
  { maxHeight, maxSize = DEFAULT_MAX_SIZE }: PosterLetteringOptions
): PosterLine[] => {
  const words = title.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];

  const layOut = (maxUnits: number) =>
    wrapWords(words, maxUnits).map(text => ({
      text,
      size: Math.min(maxSize, POSTER_LINE_WIDTH / Math.max(getTextUnits(text), 1)),
    }));
  const getHeight = (lines: PosterLine[]) => lines.reduce((total, line) => total + line.size, 0);

  let lines = layOut(0);
  for (let maxUnits = 2; getHeight(lines) > maxHeight && maxUnits <= MAX_LINE_UNITS; maxUnits += 1) {
    lines = layOut(maxUnits);
  }

  const scale = Math.min(1, maxHeight / getHeight(lines));
  return lines.map(line => ({ ...line, size: Math.floor(line.size * scale * 10) / 10 }));
};
