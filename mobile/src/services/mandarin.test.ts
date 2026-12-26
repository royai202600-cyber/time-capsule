import { describe, expect, it, vi } from 'vitest';
vi.mock('./supabase', () => ({ supabase: {} }));
vi.mock('./data', () => ({ invites: {} }));
vi.mock('@react-native-async-storage/async-storage', () => ({ default: {} }));
vi.mock('expo-speech', () => ({}));
vi.mock('../i18n', () => ({ useLanguage: () => ({ language: 'zh' }) }));
import { lessonStrings } from '../features/quests/lessonStrings';
import { huntLink } from './huntLink';
import { lessonRight, MANDARIN_BACKEND, mandarin, reshuffle, SAMPLE_LESSONS } from './mandarin';
import { mandarinVoice } from './speech';

describe('Mandarin lessons', () => {
  it('needs every word in order, without the spare tile', () => {
    const l = SAMPLE_LESSONS.build;
    expect(lessonRight(l, ['want', 'beef-noodles'])).toBe(true);
    expect(lessonRight(l, ['beef-noodles', 'want'])).toBe(false);
    expect(lessonRight(l, ['want'])).toBe(false);
    expect(lessonRight(l, ['want', 'beef-noodles', 'exit'])).toBe(false);
    expect(lessonRight(l, ['want', 'beef-noodles', 'thank-you'])).toBe(true);
    expect(lessonRight(l, ['thank-you', 'want', 'beef-noodles'])).toBe(false);
    expect(lessonRight(l, ['hello', 'want', 'beef-noodles'])).toBe(true);
  });
  it('gives every lesson a word for each option and answer', () => {
    for (const l of Object.values(SAMPLE_LESSONS)) for (const id of [...l.answer, ...l.options]) expect(l.words.some((w) => w.id === id)).toBe(true);
  });
  it('comes back in a different order with the same options', () => {
    for (let i = 0; i < 50; i++) {
      const next = reshuffle(['a', 'b', 'c']);
      expect(next).not.toEqual(['a', 'b', 'c']);
      expect([...next].sort()).toEqual(['a', 'b', 'c']);
    }
  });
  it.skipIf(MANDARIN_BACKEND)('never shows sample lessons in a build that is not development', () => {
    const quests = [{ ordinal: 1 }] as never;
    expect(mandarin.withSample('taipei', quests)).toBe(quests);
  });
  it('reads with a Taiwan voice first and never a Cantonese one', () => {
    const v = (language: string) => ({ identifier: language, language });
    expect(mandarinVoice([v('en-US'), v('zh-CN'), v('zh-TW')])?.language).toBe('zh-TW');
    expect(mandarinVoice([v('zh-HK'), v('zh_CN')])?.language).toBe('zh_CN');
    expect(mandarinVoice([{ ...v('zh-TW'), name: 'Eddy (Chinese (Taiwan))' }, { ...v('zh-TW'), name: 'Meijia' }])?.name).toBe('Meijia');
    expect(mandarinVoice([v('zh-HK'), v('yue-HK'), v('en-GB')])).toBeNull();
  });
  it('shares a link to the same hunt with my invite', () => {
    const u = new URL(huntLink('taipei', 'a b'));
    expect([u.searchParams.get('hunt'), u.searchParams.get('invite')]).toEqual(['taipei', 'a b']);
    expect(huntLink('taipei', null)).not.toContain('invite');
  });
  it('has every line in both languages', () => expect(Object.keys(lessonStrings.zh)).toEqual(Object.keys(lessonStrings.en)));
});
