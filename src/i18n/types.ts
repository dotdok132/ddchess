export type Locale = 'ru' | 'uk' | 'en' | 'tok';

export interface LocaleOption {
  code: Locale;
  label: string;
}

export const LOCALES: readonly LocaleOption[] = [
  { code: 'ru', label: 'Русский' },
  { code: 'uk', label: 'Українська' },
  { code: 'en', label: 'English' },
  { code: 'tok', label: 'toki pona' },
];
