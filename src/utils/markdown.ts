import { ChatConversation } from '../types/chat'
import { resolvePlatformLabel } from './platform'

/**
 * Convert LaTeX style delimiters to more common Markdown math blocks.
 */
export function convertMathFormula(input: string): string {
  if (!input) return input

  let result = input
  result = result.replaceAll('\\[', '$$$$').replaceAll('\\]', '$$$$')
  result = result.replaceAll('\\(', '$$').replaceAll('\\)', '$$')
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
