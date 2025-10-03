import { ChatConversation } from '../types/chat'
import { resolvePlatformLabel } from './platform'

/**
 * Convert LaTeX style delimiters to more common Markdown math blocks.
 * Also removes spaces between $ delimiters and content for better Obsidian compatibility.
 */
export function convertMathFormula(input: string): string {
  if (!input) return input

  let result = input

  // Convert \[ \] and \( \) to $$ and $
  result = result.replaceAll('\\[', '$$$$').replaceAll('\\]', '$$$$')
  result = result.replaceAll('\\(', '$$').replaceAll('\\)', '$$')

  // Fix spaces between $ delimiters and content
  // DeepSeek returns formulas like "$ \tau $" but Obsidian needs "$\tau$"
  // Match patterns like: $ content $ or $$ content $$
  result = result.replace(/\$\$\s+/g, '$$$$') // Remove space after opening $$
  result = result.replace(/\s+\$\$/g, '$$$$') // Remove space before closing $$
  result = result.replace(/\$\s+/g, '$') // Remove space after opening $
  result = result.replace(/\s+\$/g, '$') // Remove space before closing $

  return result
}

/**
 * Generate a Markdown representation of a conversation.
 */
export function generateConversationMarkdown(
  conversation: ChatConversation,
  includeMetadata: boolean
): string {
  let markdown = `# ${conversation.title}\n\n`

  if (includeMetadata) {
    const platformLabel = resolvePlatformLabel(conversation)
    markdown += `**Extracted from:** ${conversation.url}\n`
    markdown += `**Platform:** ${platformLabel}\n`
    markdown += `**Exported at:** ${new Date(conversation.extractedAt).toLocaleString()}\n\n`
    markdown += `---\n\n`
  }

  conversation.messages.forEach(message => {
    const role = message.role === 'user' ? 'User' : 'Assistant'
    markdown += `## ${role}\n\n`
    const processedContent = convertMathFormula(message.content)
    markdown += `${processedContent}\n\n`
  })

  return markdown
}
