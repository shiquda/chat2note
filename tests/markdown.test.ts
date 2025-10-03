import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { convertMathFormula, generateConversationMarkdown } from '../src/utils/markdown'
import type { ChatConversation } from '../src/types/chat'

type PartialConversation = Omit<ChatConversation, 'id'>

const baseConversation: PartialConversation = {
  title: 'Sample Conversation',
  messages: [
    {
      id: 'm1',
      role: 'user',
      content: 'Hello world',
      timestamp: Date.UTC(2024, 0, 1, 12, 0, 0),
    },
    {
      id: 'm2',
      role: 'assistant',
      content: 'Response with math $ \\tau $',
      timestamp: Date.UTC(2024, 0, 1, 12, 5, 0),
    },
  ],
  url: 'https://chat.openai.com/c/123',
  extractedAt: Date.UTC(2024, 0, 1, 12, 30, 0),
  platform: undefined,
}

test('default templates reproduce legacy Markdown output', () => {
  const conversation: ChatConversation = { id: 'conv-default', ...baseConversation }
  const result = generateConversationMarkdown(conversation, true)

  const exportedAt = new Date(conversation.extractedAt).toLocaleString()
  const assistantContent = convertMathFormula(conversation.messages[1].content)
  const expected = [
    `# ${conversation.title}`,
    '',
    `**Extracted from:** ${conversation.url}`,
    '**Platform:** ChatGPT',
    `**Exported at:** ${exportedAt}`,
    '',
    '---',
    '',
    '## User',
    '',
    'Hello world',
    '',
    '## Assistant',
    '',
    assistantContent,
    '',
    '',
  ].join('\n')

  assert.equal(result, expected)
})

test('custom templates substitute placeholders correctly', () => {
  const conversation: ChatConversation = { id: 'conv-custom', ...baseConversation }
  const output = generateConversationMarkdown(conversation, true, {
    markdownTemplate: 'Title: {{title}}\nSource: {{url}}\nMessages:\n{{messages}}--end--',
    messageTemplate: '- [{{index}}/{{messageCount}}] {{rawRole}} => {{content}}\n',
  })

  const assistantContent = convertMathFormula(conversation.messages[1].content)
  const expected = [
    `Title: ${conversation.title}`,
    `Source: ${conversation.url}`,
    'Messages:',
    '- [1/2] user => Hello world',
    `- [2/2] assistant => ${assistantContent}`,
    '--end--',
  ].join('\n')

  assert.equal(output, expected)
})

test('missing variables render as empty strings', () => {
  const conversation: ChatConversation = { id: 'conv-missing', ...baseConversation }
  const output = generateConversationMarkdown(conversation, false, {
    markdownTemplate: '{{title}} {{missing}}{{messages}}',
    messageTemplate: '{{content}}{{unknown}}',
  })

  const assistantContent = convertMathFormula(conversation.messages[1].content)
  const expected = `Sample Conversation Hello world${assistantContent}`
  assert.equal(output, expected)
})

test('blank templates fall back to defaults', () => {
  const conversation: ChatConversation = { id: 'conv-fallback', ...baseConversation }
  const fallback = generateConversationMarkdown(conversation, true, {
    markdownTemplate: '   ',
    messageTemplate: '',
  })
  const baseline = generateConversationMarkdown(conversation, true)

  assert.equal(fallback, baseline)
})

test('convertMathFormula preserves newlines while trimming spaces', () => {
  const input = '$ a $\nLine between\n$$ b $$\n'
  const output = convertMathFormula(input)
  const expected = '$a$\nLine between\n$$b$$\n'

  assert.equal(output, expected)
})
