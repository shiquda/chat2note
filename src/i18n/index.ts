/**
 * i18n Core Module
 * Cross-browser compatible internationalization support for Chrome and Firefox
 */

import type { I18nAPI, TranslationKey, Substitutions } from './types'

/**
 * Get the browser's i18n API (compatible with Chrome and Firefox)
 */
function getI18nAPI(): I18nAPI {
  // Firefox uses browser.i18n, Chrome uses chrome.i18n
  const api = globalThis.browser?.i18n || globalThis.chrome?.i18n

  if (!api) {
    console.warn('[i18n] Browser i18n API not available, using fallback')
    return createFallbackAPI()
  }

  return api as I18nAPI
}

/**
 * Fallback API for environments without browser extension context
 * Useful for testing or development
 */
function createFallbackAPI(): I18nAPI {
  return {
    getMessage: (messageName: string) => messageName,
    getUILanguage: () => 'en',
    detectLanguage: async () => ({ languages: [{ language: 'en', percentage: 100 }] }),
  }
}

/**
 * Main translation function
 * @param key - Translation key
 * @param substitutions - Optional substitution values
 * @returns Translated message
 */
export function t(key: TranslationKey, substitutions?: Substitutions): string {
  const api = getI18nAPI()
  const message = api.getMessage(key, substitutions)

  // If no translation found, return the key for debugging
  if (!message) {
    console.warn(`[i18n] Missing translation for key: ${key}`)
    return key
  }

  return message
}

/**
 * Get the current UI language
 * @returns Language code (e.g., 'en', 'zh-CN')
 */
export function getCurrentLocale(): string {
  const api = getI18nAPI()
  return api.getUILanguage()
}

/**
 * Get the base language code without region
 * Example: 'zh-CN' -> 'zh', 'en-US' -> 'en'
 */
export function getBaseLanguage(): string {
  const locale = getCurrentLocale()
  return locale.split('-')[0]
}

/**
 * Check if current language is Chinese
 */
export function isChineseLocale(): boolean {
  const base = getBaseLanguage()
  return base === 'zh'
}

/**
 * Check if current language is English
 */
export function isEnglishLocale(): boolean {
  const base = getBaseLanguage()
  return base === 'en'
}

/**
 * Format a message with named placeholders
 * This is a helper for complex placeholder scenarios
 *
 * Example:
 * formatMessage('Hello, {name}! You have {count} messages.', { name: 'John', count: '5' })
 * -> 'Hello, John! You have 5 messages.'
 */
export function formatMessage(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key) => {
    return values[key]?.toString() || match
  })
}

// Export the translation function as default
export default t

// Re-export types
export type { TranslationKey, Substitutions } from './types'
