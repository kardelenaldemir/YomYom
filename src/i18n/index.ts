import { useCallback, useMemo } from 'react';

import type { AppLanguage } from '@/domain';
import { useSettingsStore } from '@/stores/settingsStore';

import { achievementEnglish, knownErrorEnglish, mascotEnglish } from './catalog';
import { appTranslations } from './translations/app';
import { authTranslations } from './translations/auth';
import { deleteTranslations } from './translations/delete';
import { healthTranslations } from './translations/health';
import { privacyTranslations } from './translations/privacy';
import { settingsTranslations } from './translations/settings';

const turkishTranslations: Record<string, string> = {
  ...authTranslations,
  ...appTranslations,
  ...settingsTranslations,
  ...privacyTranslations,
  ...healthTranslations,
  ...deleteTranslations,
};

export type TranslationKey = string;
type Replacements = Record<string, string | number>;

export function localeForLanguage(language: AppLanguage): string {
  return language === 'en' ? 'en-US' : 'tr-TR';
}

export function translate(
  language: AppLanguage,
  key: TranslationKey,
  replacements?: Replacements,
): string {
  let value = language === 'tr' ? turkishTranslations[key] ?? key : key;
  for (const [name, replacement] of Object.entries(replacements ?? {})) {
    value = value.replaceAll(`{${name}}`, String(replacement));
  }
  return value;
}

export function useI18n() {
  const language = useSettingsStore((state) => state.language);
  const locale = localeForLanguage(language);
  const t = useCallback(
    (key: TranslationKey, replacements?: Replacements) =>
      translate(language, key, replacements),
    [language],
  );

  return useMemo(() => ({
    language,
    locale,
    t,
    formatNumber: (value: number) =>
      new Intl.NumberFormat(locale).format(Math.max(0, Math.round(value))),
    formatPercent: (value: number) =>
      language === 'en' ? `${Math.round(value)}%` : `%${Math.round(value)}`,
    formatDistance: (kilometers: number) => {
      const safeKilometers = Math.max(0, kilometers);
      if (safeKilometers < 1) {
        return `${Math.round(safeKilometers * 1_000)} m`;
      }
      const value = new Intl.NumberFormat(locale, {
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
      }).format(safeKilometers);
      return `${value} km`;
    },
    formatMinutes: (minutes: number) => {
      const safeMinutes = Math.max(0, Math.round(minutes));
      if (safeMinutes < 60) {
        return language === 'en'
          ? `${safeMinutes} min`
          : `${safeMinutes} dk`;
      }
      const hours = Math.floor(safeMinutes / 60);
      const remaining = safeMinutes % 60;
      if (language === 'en') {
        return remaining ? `${hours} hr ${remaining} min` : `${hours} hr`;
      }
      return remaining ? `${hours} sa ${remaining} dk` : `${hours} sa`;
    },
    achievementCopy: (id: string, title: string, description: string) =>
      language === 'en'
        ? achievementEnglish[id] ?? [title, description]
        : [title, description],
    mascotStageLabel: (id: keyof typeof mascotEnglish) =>
      t(mascotEnglish[id]),
    localizeError: (message: string) =>
      language === 'en' ? knownErrorEnglish[message] ?? message : message,
  }), [language, locale, t]);
}
