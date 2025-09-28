import { BaseParser } from './base'
import { SiteConfig } from './interface'
import { ChatConversation, ChatMessage } from '../../types/chat'

export class ClaudeParser extends BaseParser {
  private static config: SiteConfig = {
    name: 'Claude',
    hostnames: ['claude.ai', 'www.claude.ai'],
    titleSelectors: [
      'header [data-testid="chat-title"]',
      'main h1',
      'title',
      '[data-testid="conversation-title"]',
      '.conversation-title',
    ],
    messageContainerSelectors: [
      '[data-testid="message"]',
      '[data-testid="chat-message"]',
      '[data-testid="message-row"]',
      '[data-testid="conversation-turn"]',
      'main [data-testid="message-bubble"]',
      '[data-testid="conversation-turn-*"]',
      '.conversation-turn',
      '.message',
      '.chat-message',
      '[role="presentation"] .prose',
    ],
    userMessageSelectors: [
      '[data-testid*="user"]',
      '[data-author-role="user"]',
      '[data-role="user"]',
      '[data-testid="prompt"]',
      '[data-message-author-role="user"]',
      '.user-message',
      '[data-testid="human-message"]',
    ],
    assistantMessageSelectors: [
      '[data-testid*="assistant"]',
      '[data-author-role="assistant"]',
      '[data-role="assistant"]',
      '[data-testid="bot-message"]',
      '[data-message-author-role="assistant"]',
      '.assistant-message',
      '[data-testid="ai-message"]',
      '.model-response',
    ],
    contentSelectors: [
      '[data-testid="message-markdown"]',
      '[data-testid="message-content"]',
      '[data-testid="message-bubble"]',
      '.markdown',
      '.prose',
      '.whitespace-pre-wrap',
      '.message-content',
      '.text-content',
      '[data-testid="message-text"]',
    ],
  }

  constructor() {
    super(ClaudeParser.config)
  }

  extractConversation(): ChatConversation | null {
    try {
      console.log('[Claude] Starting to extract conversation...')

      const messages = this.extractClaudeMessages()
      console.log(`[Claude] Extracted ${messages.length} messages`)

      if (messages.length === 0) {
        console.warn('[Claude] No messages extracted from the current view')
        return null
      }

      const conversation = this.createConversation(messages)
      console.log('[Claude] Successfully extracted conversation', {
        title: conversation.title,
        messagesCount: messages.length,
      })

      return conversation
    } catch (error) {
      console.error('[Claude] Error extracting conversation:', error)
      return null
    }
  }

  getSiteName(): string {
    return this.config.name
  }

  private extractClaudeMessages(): ChatMessage[] {
    const containers = this.collectMessageContainers()
    const messages: ChatMessage[] = []

    containers.forEach((container, index) => {
      try {
        const message = this.extractMessageFromContainer(container, index)
        if (message) {
          messages.push(message)
        }
      } catch (error) {
        console.warn(`[Claude] Failed to extract message at index ${index}:`, error)
      }
    })

    return messages
  }

  private collectMessageContainers(): Element[] {
    const seen = new Set<Element>()
    const containers: Element[] = []

    this.config.messageContainerSelectors.forEach(selector => {
      const elements = document.querySelectorAll(selector)
      elements.forEach(element => {
        if (!seen.has(element)) {
          seen.add(element)
          containers.push(element)
        }
      })
    })

    if (containers.length === 0) {
      const fallbackSelector = '[data-testid="message-group"], [data-testid="chat-history-item"]'
      document.querySelectorAll(fallbackSelector).forEach(element => {
        if (!seen.has(element)) {
          seen.add(element)
          containers.push(element)
        }
      })
    }

    return containers
  }

  protected override detectMessageRole(container: Element): 'user' | 'assistant' | null {
    const baseRole = super.detectMessageRole(container)
    if (baseRole) {
      return baseRole
    }

    const roleAttr =
      container.getAttribute('data-author-role') ||
      container.getAttribute('data-role') ||
      container.getAttribute('data-message-author-role')

    if (roleAttr) {
      const normalized = roleAttr.toLowerCase()
      if (normalized.includes('user')) {
        return 'user'
      }
      if (normalized.includes('assistant') || normalized.includes('bot')) {
        return 'assistant'
      }
    }

    const testId = container.getAttribute('data-testid')?.toLowerCase()
    if (testId) {
      if (testId.includes('user')) {
        return 'user'
      }
      if (testId.includes('assistant') || testId.includes('bot')) {
        return 'assistant'
      }
    }

    if (container.querySelector('[data-testid="user-avatar"], [data-testid="prompt"]')) {
      return 'user'
    }

    if (
      container.querySelector('[data-testid="assistant-avatar"], [data-testid="message-markdown"]')
    ) {
      return 'assistant'
    }

    return null
  }

  protected override extractMessageContent(container: Element): string {
    const content = super.extractMessageContent(container)
    if (content.trim()) {
      return content
    }

    const markdownContainer = container.querySelector('[data-testid="message-markdown"]')
    if (markdownContainer) {
      return this.extractTextContent(markdownContainer)
    }

    const bubbleContainer = container.querySelector(
      '[data-testid="message-bubble"], [data-testid="message-content"]'
    )
    if (bubbleContainer) {
      return this.extractTextContent(bubbleContainer)
    }

    const textSegments = Array.from(
      container.querySelectorAll<HTMLElement>(
        '[data-testid="message-bubble"] p, [data-testid="message-markdown"] p, .markdown p, .prose p'
      )
    )
      .map(segment => segment.textContent?.trim() ?? '')
      .filter(Boolean)

    return textSegments.join('\n\n')
  }

  protected override extractMessageFromContainer(
    container: Element,
    index: number
  ): ChatMessage | null {
    const message = super.extractMessageFromContainer(container, index)
    if (message) {
      return message
    }

    const role = this.detectMessageRole(container)
    if (!role) {
      return null
    }

    const content = this.extractMessageContent(container)
    if (!content.trim()) {
      return null
    }

    return {
      id: `claude_msg_${index}_${Date.now()}`,
      content: content.trim(),
      role,
      timestamp: Date.now(),
    }
  }
}
