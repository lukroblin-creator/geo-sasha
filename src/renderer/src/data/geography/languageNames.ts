export type LanguageNameLocale = 'fr' | 'en' | 'es'

const supplementalLanguageNames: Record<string, Record<LanguageNameLocale, string>> = {
  wni: {
    fr: 'Comorien ndzwani (anjouanais)',
    en: 'Ndzwani Comorian',
    es: 'Comorense ndzwani'
  },
  zdj: {
    fr: 'Comorien ngazidja (grand comorien)',
    en: 'Ngazidja Comorian',
    es: 'Comorense ngazidja'
  }
}

export function getSupplementalLanguageName(
  code: string,
  locale: LanguageNameLocale
): string | null {
  return supplementalLanguageNames[code.toLowerCase()]?.[locale] ?? null
}
