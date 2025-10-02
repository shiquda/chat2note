#!/usr/bin/env node
/**
 * i18n Translation Script
 *
 * This script uses AI to translate English locale to other languages.
 * It ensures all keys from English are translated while preserving:
 * - JSON structure
 * - Placeholders ($1$, $TARGET$, etc.)
 * - Description fields
 */

import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'fs'
import { join } from 'path'

// Paths
const LOCALES_DIR = join(process.cwd(), 'public', '_locales')
const EN_MESSAGES_PATH = join(LOCALES_DIR, 'en', 'messages.json')

// Language configurations
const LANGUAGES = {
  zh_CN: {
    name: 'Simplified Chinese',
    nativeName: '简体中文',
  },
  fr: {
    name: 'French',
    nativeName: 'Français',
  },
  // Add more languages here
}

// Colors for terminal output
const colors = {
  reset: '\x1b[0m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m',
  bold: '\x1b[1m',
}

interface MessageEntry {
  message: string
  description?: string
  placeholders?: Record<string, unknown>
}

interface Messages {
  [key: string]: MessageEntry
}

/**
 * Load English messages
 */
function loadEnglishMessages(): Messages {
  try {
    const content = readFileSync(EN_MESSAGES_PATH, 'utf-8')
    return JSON.parse(content)
  } catch {
    console.error(`${colors.red}❌ Error loading English messages:${colors.reset}`)
    process.exit(1)
  }
}

/**
 * Load existing messages for a locale
 */
function loadExistingMessages(locale: string): Messages | null {
  try {
    const messagesPath = join(LOCALES_DIR, locale, 'messages.json')
    const content = readFileSync(messagesPath, 'utf-8')
    return JSON.parse(content)
  } catch {
    return null
  }
}

/**
 * Save messages to a locale
 */
function saveMessages(locale: string, messages: Messages) {
  const localePath = join(LOCALES_DIR, locale)
  const messagesPath = join(localePath, 'messages.json')

  // Create directory if it doesn't exist
  if (!existsSync(localePath)) {
    mkdirSync(localePath, { recursive: true })
  }

  // Write with proper formatting
  writeFileSync(messagesPath, JSON.stringify(messages, null, 2) + '\n', 'utf-8')
}

/**
 * Generate translation prompt for AI
 */
function generateTranslationPrompt(
  entries: [string, MessageEntry][],
  targetLanguage: string,
  languageName: string
): string {
  const entriesJson = JSON.stringify(Object.fromEntries(entries), null, 2)

  return `Translate the following i18n messages from English to ${languageName} (${targetLanguage}).

IMPORTANT INSTRUCTIONS:
1. Translate ONLY the "message" field values
2. Keep the "description" field in English (it's for developers)
3. Preserve ALL placeholders exactly as they are (e.g., $TARGET$, $FORMAT$, $1$, $2$, {{title}}, {{date}}, etc.)
4. Maintain the exact JSON structure
5. Keep all special characters, newlines (\\n), and escape sequences
6. For technical terms (Notion, Markdown, JSON, API, etc.), keep them as-is
7. Ensure natural and idiomatic translations

Input JSON:
${entriesJson}

Please respond with ONLY the translated JSON object, no additional text or explanation.`
}

/**
 * Call AI API to translate
 * This is a mock function - replace with actual API call
 */
async function translateWithAI(
  entries: [string, MessageEntry][],
  targetLanguage: string,
  languageName: string
): Promise<Messages> {
  const prompt = generateTranslationPrompt(entries, targetLanguage, languageName)

  console.log(`${colors.yellow}⚠️  AI Translation requires manual setup${colors.reset}`)
  console.log(
    `\n${colors.cyan}To translate, use the following prompt with Claude or ChatGPT:${colors.reset}`
  )
  console.log(`${colors.blue}${'='.repeat(80)}${colors.reset}`)
  console.log(prompt)
  console.log(`${colors.blue}${'='.repeat(80)}${colors.reset}\n`)

  console.log(`${colors.yellow}After getting the translation:${colors.reset}`)
  console.log(`1. Copy the JSON response`)
  console.log(`2. Save it to: ${join(LOCALES_DIR, targetLanguage, 'messages.json')}`)
  console.log(`3. Run 'node scripts/check-i18n.ts' to verify\n`)

  // For now, return a skeleton structure
  const translated: Messages = {}
  for (const [key, entry] of entries) {
    translated[key] = {
      message: `[TO_TRANSLATE] ${entry.message}`,
      description: entry.description,
      ...(entry.placeholders && { placeholders: entry.placeholders }),
    }
  }

  return translated
}

/**
 * Translate to a specific language
 */
async function translateToLanguage(locale: string, languageName: string) {
  console.log(
    `\n${colors.cyan}${colors.bold}Translating to ${languageName} (${locale})...${colors.reset}`
  )

  // Load English messages
  const enMessages = loadEnglishMessages()
  const enEntries = Object.entries(enMessages)

  // Load existing translations (if any)
  const existingMessages = loadExistingMessages(locale)

  // Determine which keys need translation
  const keysToTranslate = enEntries.filter(([key]) => {
    if (!existingMessages) return true
    return !existingMessages[key] || existingMessages[key].message.startsWith('[TO_TRANSLATE]')
  })

  if (keysToTranslate.length === 0) {
    console.log(`${colors.green}✅ All keys already translated for ${locale}${colors.reset}`)
    return
  }

  console.log(
    `${colors.blue}📝 Keys to translate: ${keysToTranslate.length}/${enEntries.length}${colors.reset}`
  )

  // Translate with AI
  const translated = await translateWithAI(keysToTranslate, locale, languageName)

  // Merge with existing translations
  const finalMessages: Messages = {
    ...(existingMessages || {}),
    ...translated,
  }

  // Ensure all keys from English are present
  for (const [key, entry] of enEntries) {
    if (!finalMessages[key]) {
      finalMessages[key] = {
        message: `[TO_TRANSLATE] ${entry.message}`,
        description: entry.description,
        ...(entry.placeholders && { placeholders: entry.placeholders }),
      }
    }
  }

  // Save
  saveMessages(locale, finalMessages)
  console.log(
    `${colors.green}✅ Saved translation skeleton to ${locale}/messages.json${colors.reset}`
  )
}

/**
 * Main function
 */
async function main() {
  const args = process.argv.slice(2)

  console.log(`${colors.bold}${colors.cyan}🌍 i18n Translation Script${colors.reset}\n`)

  if (args.length === 0) {
    console.log(`${colors.yellow}Usage:${colors.reset}`)
    console.log(`  node scripts/translate-i18n.ts <locale>`)
    console.log(`  node scripts/translate-i18n.ts all`)
    console.log()
    console.log(`${colors.yellow}Available locales:${colors.reset}`)
    for (const [locale, { name, nativeName }] of Object.entries(LANGUAGES)) {
      console.log(`  ${locale} - ${name} (${nativeName})`)
    }
    console.log()
    process.exit(0)
  }

  const targetLocale = args[0]

  if (targetLocale === 'all') {
    // Translate all languages
    for (const [locale, { name }] of Object.entries(LANGUAGES)) {
      await translateToLanguage(locale, name)
    }
  } else if (LANGUAGES[targetLocale as keyof typeof LANGUAGES]) {
    // Translate specific language
    const { name } = LANGUAGES[targetLocale as keyof typeof LANGUAGES]
    await translateToLanguage(targetLocale, name)
  } else {
    console.error(`${colors.red}❌ Unknown locale: ${targetLocale}${colors.reset}`)
    console.log(
      `${colors.yellow}Available locales:${colors.reset} ${Object.keys(LANGUAGES).join(', ')}`
    )
    process.exit(1)
  }

  console.log(`\n${colors.green}${colors.bold}✅ Translation process complete${colors.reset}`)
  console.log(`${colors.yellow}Next steps:${colors.reset}`)
  console.log(`1. Review the generated prompts above`)
  console.log(`2. Use Claude/ChatGPT to translate`)
  console.log(`3. Copy the JSON responses to the appropriate locale files`)
  console.log(`4. Run 'node scripts/check-i18n.ts' to verify`)
}

main()
