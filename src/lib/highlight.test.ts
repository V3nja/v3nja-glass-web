import { describe, expect, it } from 'vitest';
import { codePattern, splitByCodes } from './highlight';

describe('codePattern', () => {
  it('matches digit groups with optional separators', () => {
    const re = codePattern('482913');
    expect(re.test('482913')).toBe(true);
    re.lastIndex = 0;
    expect(re.test('482 913')).toBe(true);
    re.lastIndex = 0;
    expect(re.test('482-913')).toBe(true);
    re.lastIndex = 0;
    expect(re.test('1482913')).toBe(false);
    re.lastIndex = 0;
    expect(re.test('4829130')).toBe(false);
  });

  it('matches alphanumeric codes case-insensitively with boundaries', () => {
    const re = codePattern('AB12CD');
    expect(re.test('ab12cd')).toBe(true);
    expect(re.test('xAB12CD')).toBe(false);
  });
});

describe('splitByCodes', () => {
  it('splits text around code matches', () => {
    const parts = splitByCodes('Your code is 482 913 — do not share.', ['482913']);
    expect(parts).toEqual([
      { text: 'Your code is ', match: false },
      { text: '482 913', match: true },
      { text: ' — do not share.', match: false },
    ]);
  });

  it('returns the normalized text when no codes match', () => {
    expect(splitByCodes('hello', [])).toEqual([{ text: 'hello', match: false }]);
    expect(splitByCodes('hello world', ['999999'])).toEqual([{ text: 'hello world', match: false }]);
  });
});
