/**
 * i18n Core Module
 * Cross-browser compatible internationalization support for Chrome and Firefox
 * Supports user-selectable language preferences
 */

import type { TranslationKey, Substitutions } from './types'
import { getEffectiveLocale } from './language-manager'

// Translation messages cache
let currentMessages: Record<string, any> = {}
let currentLocale: string = 'en'

/**
 * Initialize i18n system
 * Loads messages based on user preference
 */
export async function initI18n(): Promise<void> {
  try {
    // Get user's language preference
    const browserAPI = globalThis.browser || globalThis.chrome
    if (browserAPI?.storage) {
      const result = await browserAPI.storage.sync.get('chat2note-language-preference')
      const preference = result['chat2note-language-preference'] || 'auto'
      currentLocale = getEffectiveLocale(preference)
    } else {
      currentLocale = getEffectiveLocale('auto')
    }

    // Load translation messages for the determined locale
    await loadMessages(currentLocale)
  } catch (error) {
    console.error('[i18n] Failed to initialize:', error)
    // Fallback to English
    currentLocale = 'en'
    await loadMessages('en')
  }
}

/**
 * Load messages for a specific locale
 */
async function loadMessages(locale: string): Promise<void> {
  try {
    const browserAPI = globalThis.browser || globalThis.chrome
    if (!browserAPI?.runtime?.getURL) {
      console.error('[i18n] Browser API not available')
      currentMessages = {}
      return
    }

    const url = browserAPI.runtime.getURL(`_locales/${locale}/messages.json`)
    console.log(`[i18n] Loading messages from: ${url}`)

    // Try using fetch with better error handling
    try {
      const response = await fetch(url)

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`)
      }

      const messages = await response.json()
      currentMessages = messages
      console.log(
        `[i18n] Successfully loaded ${Object.keys(messages).length} messages for locale ${locale}`
      )
    } catch (fetchError) {
      console.error(
        `[i18n] Fetch failed for locale ${locale}, trying alternative method:`,
        fetchError
      )

      // Fallback: try using XMLHttpRequest which may have better compatibility in content scripts
      const messages = await loadMessagesViaXHR(url)
      currentMessages = messages
      console.log(
        `[i18n] Successfully loaded ${Object.keys(messages).length} messages via XHR for locale ${locale}`
      )
    }
  } catch (error) {
    console.error(`[i18n] Failed to load messages for locale ${locale}:`, error)
    currentMessages = {}
  }
}

/**
 * Fallback method to load messages using XMLHttpRequest
 */
function loadMessagesViaXHR(url: string): Promise<Record<string, any>> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('GET', url, true)
    xhr.responseType = 'json'

    xhr.onload = () => {
      if (xhr.status === 200) {
        resolve(xhr.response)
      } else {
        reject(new Error(`XHR failed with status ${xhr.status}`))
      }
    }

    xhr.onerror = () => {
      reject(new Error('XHR network error'))
    }

    xhr.send()
  })
}

/**
 * Main translation function
 * @param key - Translation key
 * @param substitutions - Optional substitution values (can be string, array, or object)
 * @returns Translated message
 */
export function t(key: TranslationKey, substitutions?: Substitutions): string {
  const messageEntry = currentMessages[key]

  if (!messageEntry || !messageEntry.message) {
    console.warn(`[i18n] Missing translation for key: ${key}`)
    return key
  }

  let message = messageEntry.message

  // Handle substitutions
  if (substitutions) {
    if (Array.isArray(substitutions)) {
      // Array substitutions: replace $1$, $2$, etc.
      substitutions.forEach((value, index) => {
        const placeholder = `$${index + 1}$`
        message = message.replace(new RegExp(placeholder.replace(/\$/g, '\\$'), 'g'), String(value))
      })
    } else if (typeof substitutions === 'object') {
      // Object substitutions: replace $KEY$ with corresponding value
      Object.entries(substitutions as Record<string, string | number>).forEach(([key, value]) => {
        const placeholder = `$${key.toUpperCase()}$`
        message = message.replace(new RegExp(placeholder.replace(/\$/g, '\\$'), 'g'), String(value))
      })
    } else {
      // Single string substitution: replace $1$
      message = message.replace(/\$1\$/g, String(substitutions))
    }
  }

  return message
}

/**
 * Get the current UI language
 * @returns Language code (e.g., 'en', 'zh_CN')
 */
export function getCurrentLocale(): string {
  return currentLocale
}

/**
 * Get the base language code without region
 * Example: 'zh_CN' -> 'zh', 'en' -> 'en'
 */
export function getBaseLanguage(): string {
  return currentLocale.split('_')[0]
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
