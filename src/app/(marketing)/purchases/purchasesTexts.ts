import type { LanguageCode } from '@/lib/i18n/constants'
import purchasesEN from '@/lib/i18n/locales/en/purchases.json'
import purchasesRU from '@/lib/i18n/locales/ru/purchases.json'
import purchasesES from '@/lib/i18n/locales/es/purchases.json'
import purchasesDE from '@/lib/i18n/locales/de/purchases.json'

export type PurchasesTexts = typeof purchasesEN

export const PURCHASES_TEXTS: Record<LanguageCode, PurchasesTexts> = {
    en: purchasesEN,
    ru: purchasesRU,
    es: purchasesES,
    de: purchasesDE,
}
