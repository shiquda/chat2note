import { ParserRegistry } from '../src/content-scripts/parsers/registry'
import { notificationBoard } from '../src/services/notification-board'
import { DEFAULT_CONFIG } from '../src/config/defaults'
import { EXPORT_TARGETS, type ExportTargetDefinition } from '../src/config/ui-constants'
import { ExportOptions } from '../src/types/export'
import { ChatConversation, ChatMessage } from '../src/types/chat'
import { configStorage, CONFIG_STORAGE_KEY } from '../src/config/storage'
import { migrateConfig } from '../src/config/serializer'
import { applyThemePreference, applyThemeTokens } from '../src/utils/theme'
import t from '../src/i18n'

type CleanupHandle = () => void

declare global {
  interface Window {
    __chat2noteCleanup?: CleanupHandle
  }
}

const FALLBACK_EXPORT_OPTIONS: ExportOptions = {
  format: 'markdown',
  target: 'local',
  includeMetadata: true,
  scope: 'all',
}

const DEFAULT_STYLE_ID = 'chat2note-export-style'
const CONTAINER_ID = 'chat2note-export-container'

type DefaultOptionsResponse = {
  success: boolean
  result?: Partial<ExportOptions>
}

const fetchDefaultExportOptions = async (): Promise<ExportOptions> => {
  try {
    const response = (await chrome.runtime.sendMessage({
      type: 'GET_DEFAULT_EXPORT_OPTIONS',
    })) as DefaultOptionsResponse | undefined

    if (response?.success && response.result) {
      const format = response.result.format ?? FALLBACK_EXPORT_OPTIONS.format
      const target = response.result.target ?? FALLBACK_EXPORT_OPTIONS.target
      const includeMetadata =
        typeof response.result.includeMetadata === 'boolean'
          ? response.result.includeMetadata
          : FALLBACK_EXPORT_OPTIONS.includeMetadata

      const scope =
        (response.result.scope as ExportOptions['scope'] | undefined) ??
        FALLBACK_EXPORT_OPTIONS.scope

      return {
        format,
        target,
        includeMetadata,
        scope,
      }
    }
  } catch (error) {
    console.error('Chat2Note: Failed to fetch default export options', error)
  }

  return { ...FALLBACK_EXPORT_OPTIONS }
}

/**
 * 简化的消息选择管理器
 * 基于索引进行选择管理，不再直接操作 DOM
 */
class MessageSelectionManager {
  private selectedIndices = new Set<number>()
  private scope: ExportOptions['scope'] = 'all'

  setScope(scope: ExportOptions['scope'] = 'all'): void {
    const nextScope = scope ?? 'all'
    if (this.scope === nextScope) {
      return
    }

    this.scope = nextScope

    if (this.scope === 'all') {
      this.clearSelection()
    }
  }

  getScope(): ExportOptions['scope'] {
    return this.scope ?? 'all'
  }

  clearSelection(): void {
    this.selectedIndices.clear()
  }

  selectAll(count: number): void {
    this.selectedIndices.clear()
    for (let i = 0; i < count; i++) {
      this.selectedIndices.add(i)
    }
  }

  toggleSelection(index: number): void {
    if (this.selectedIndices.has(index)) {
      this.selectedIndices.delete(index)
    } else {
      this.selectedIndices.add(index)
    }
  }

  setSelection(indices: number[]): void {
    this.selectedIndices.clear()
    indices.forEach(i => this.selectedIndices.add(i))
  }

  isSelected(index: number): boolean {
    return this.selectedIndices.has(index)
  }

  hasSelection(): boolean {
    return this.selectedIndices.size > 0
  }

  getSelectedCount(): number {
    return this.selectedIndices.size
  }

  getSelectedIndices(): number[] {
    return Array.from(this.selectedIndices).sort((a, b) => a - b)
  }

  filterConversation(conversation: ChatConversation): ChatConversation {
    if ((this.scope ?? 'all') !== 'selected') {
      return conversation
    }

    if (!this.selectedIndices.size) {
      return { ...conversation, messages: [] }
    }

    const filteredMessages = conversation.messages.filter((_, index) =>
      this.selectedIndices.has(index)
    )

    return { ...conversation, messages: filteredMessages }
  }

  destroy(): void {
    this.selectedIndices.clear()
  }
}

/**
 * 预览卡片组件
 * 用于显示消息列表并支持多选
 */
class MessagePreviewCard {
  private static readonly PREVIEW_CARD_ID = 'chat2note-preview-card'
  private static readonly MESSAGE_COLLAPSE_THRESHOLD = 150

  private container: HTMLElement | null = null
  private messages: ChatMessage[] = []
  private expandedIndices = new Set<number>()
  private onConfirm: ((selectedIndices: number[]) => void) | null = null
  private onCancel: (() => void) | null = null
  private selectionManager: MessageSelectionManager

  constructor(selectionManager: MessageSelectionManager) {
    this.selectionManager = selectionManager
  }

  show(
    messages: ChatMessage[],
    onConfirm: (selectedIndices: number[]) => void,
    onCancel: () => void
  ): void {
    this.messages = messages
    this.onConfirm = onConfirm
    this.onCancel = onCancel
    this.expandedIndices.clear()

    // 默认全选
    this.selectionManager.selectAll(messages.length)

    this.render()
  }

  hide(): void {
    if (this.container && this.container.parentNode) {
      this.container.parentNode.removeChild(this.container)
    }
    this.container = null
    this.messages = []
    this.expandedIndices.clear()
    this.onConfirm = null
    this.onCancel = null
  }

  private render(): void {
    // 移除已存在的卡片
    const existing = document.getElementById(MessagePreviewCard.PREVIEW_CARD_ID)
    if (existing) {
      existing.remove()
    }

    // 创建模态框容器
    this.container = document.createElement('div')
    this.container.id = MessagePreviewCard.PREVIEW_CARD_ID
    this.container.className = 'chat2note-preview-modal'
    this.container.setAttribute('role', 'dialog')
    this.container.setAttribute('aria-modal', 'true')
    this.container.setAttribute('aria-labelledby', 'chat2note-preview-title')

    // 创建遮罩
    const backdrop = document.createElement('div')
    backdrop.className = 'chat2note-preview-backdrop'
    backdrop.addEventListener('click', () => this.handleCancel())

    // 创建卡片内容
    const card = document.createElement('div')
    card.className = 'chat2note-preview-card'
    card.addEventListener('click', e => e.stopPropagation())

    // 标题
    const header = document.createElement('div')
    header.className = 'chat2note-preview-header'
    const title = document.createElement('h2')
    title.id = 'chat2note-preview-title'
    title.className = 'chat2note-preview-title'
    title.textContent = '选择要导出的消息'
    header.appendChild(title)

    // 工具栏（全选/取消全选）
    const toolbar = document.createElement('div')
    toolbar.className = 'chat2note-preview-toolbar'

    const selectAllBtn = document.createElement('button')
    selectAllBtn.type = 'button'
    selectAllBtn.className = 'chat2note-preview-toolbar-btn'
    selectAllBtn.textContent = '全选'
    selectAllBtn.addEventListener('click', () => this.handleSelectAll())

    const deselectAllBtn = document.createElement('button')
    deselectAllBtn.type = 'button'
    deselectAllBtn.className = 'chat2note-preview-toolbar-btn'
    deselectAllBtn.textContent = '取消全选'
    deselectAllBtn.addEventListener('click', () => this.handleDeselectAll())

    toolbar.appendChild(selectAllBtn)
    toolbar.appendChild(deselectAllBtn)

    // 消息列表容器
    const messageList = document.createElement('div')
    messageList.className = 'chat2note-preview-messages'

    this.messages.forEach((message, index) => {
      const messageItem = this.createMessageItem(message, index)
      messageList.appendChild(messageItem)
    })

    // 底部按钮
    const footer = document.createElement('div')
    footer.className = 'chat2note-preview-footer'

    const cancelBtn = document.createElement('button')
    cancelBtn.type = 'button'
    cancelBtn.className = 'chat2note-preview-btn chat2note-preview-btn-cancel'
    cancelBtn.textContent = '取消'
    cancelBtn.addEventListener('click', () => this.handleCancel())

    const confirmBtn = document.createElement('button')
    confirmBtn.type = 'button'
    confirmBtn.className = 'chat2note-preview-btn chat2note-preview-btn-confirm'
    confirmBtn.textContent = '确认导出'
    confirmBtn.addEventListener('click', () => this.handleConfirm())

    footer.appendChild(cancelBtn)
    footer.appendChild(confirmBtn)

    // 组装卡片
    card.appendChild(header)
    card.appendChild(toolbar)
    card.appendChild(messageList)
    card.appendChild(footer)

    // 组装模态框
    this.container.appendChild(backdrop)
    this.container.appendChild(card)

    // 添加到页面
    document.body.appendChild(this.container)

    // 阻止背景滚动
    document.body.style.overflow = 'hidden'
  }

  private createMessageItem(message: ChatMessage, index: number): HTMLElement {
    const item = document.createElement('div')
    item.className = 'chat2note-preview-message-item'
    item.setAttribute('data-index', index.toString())

    // 复选框
    const checkbox = document.createElement('input')
    checkbox.type = 'checkbox'
    checkbox.className = 'chat2note-preview-checkbox'
    checkbox.checked = this.selectionManager.isSelected(index)
    checkbox.addEventListener('change', () => {
      this.selectionManager.toggleSelection(index)
    })

    // 消息头部（角色 + 图标）
    const messageHeader = document.createElement('div')
    messageHeader.className = 'chat2note-preview-message-header'

    const roleIcon = document.createElement('span')
    roleIcon.className = `chat2note-preview-role-icon chat2note-preview-role-${message.role}`
    roleIcon.innerHTML = this.getRoleIcon(message.role)

    const roleLabel = document.createElement('span')
    roleLabel.className = 'chat2note-preview-role-label'
    roleLabel.textContent = message.role === 'user' ? '用户' : '助手'

    const timestamp = document.createElement('span')
    timestamp.className = 'chat2note-preview-timestamp'
    timestamp.textContent = new Date(message.timestamp).toLocaleTimeString('zh-CN', {
      hour: '2-digit',
      minute: '2-digit',
    })

    messageHeader.appendChild(roleIcon)
    messageHeader.appendChild(roleLabel)
    messageHeader.appendChild(timestamp)

    // 消息内容
    const contentWrapper = document.createElement('div')
    contentWrapper.className = 'chat2note-preview-message-content'

    const needsCollapse = message.content.length > MessagePreviewCard.MESSAGE_COLLAPSE_THRESHOLD
    const isExpanded = this.expandedIndices.has(index)

    const content = document.createElement('div')
    content.className = 'chat2note-preview-content-text'

    if (needsCollapse && !isExpanded) {
      content.textContent =
        message.content.slice(0, MessagePreviewCard.MESSAGE_COLLAPSE_THRESHOLD) + '...'
    } else {
      content.textContent = message.content
    }

    contentWrapper.appendChild(content)

    // 折叠/展开按钮
    if (needsCollapse) {
      const toggleBtn = document.createElement('button')
      toggleBtn.type = 'button'
      toggleBtn.className = 'chat2note-preview-toggle-btn'
      toggleBtn.textContent = isExpanded ? '收起' : '展开'
      toggleBtn.addEventListener('click', () => {
        if (this.expandedIndices.has(index)) {
          this.expandedIndices.delete(index)
        } else {
          this.expandedIndices.add(index)
        }
        this.updateMessageItem(item, message, index)
      })
      contentWrapper.appendChild(toggleBtn)
    }

    // 组装消息项
    const messageContent = document.createElement('div')
    messageContent.className = 'chat2note-preview-message-main'
    messageContent.appendChild(messageHeader)
    messageContent.appendChild(contentWrapper)

    item.appendChild(checkbox)
    item.appendChild(messageContent)

    return item
  }

  private updateMessageItem(item: HTMLElement, message: ChatMessage, index: number): void {
    const isExpanded = this.expandedIndices.has(index)
    const content = item.querySelector('.chat2note-preview-content-text')
    const toggleBtn = item.querySelector('.chat2note-preview-toggle-btn')

    if (content) {
      if (isExpanded) {
        content.textContent = message.content
      } else {
        content.textContent =
          message.content.slice(0, MessagePreviewCard.MESSAGE_COLLAPSE_THRESHOLD) + '...'
      }
    }

    if (toggleBtn) {
      toggleBtn.textContent = isExpanded ? '收起' : '展开'
    }
  }

  private getRoleIcon(role: 'user' | 'assistant'): string {
    if (role === 'user') {
      // User icon
      return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
        <circle cx="12" cy="7" r="4"></circle>
      </svg>`
    } else {
      // Assistant/bot icon
      return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <rect x="3" y="11" width="18" height="10" rx="2"></rect>
        <circle cx="12" cy="5" r="2"></circle>
        <path d="M12 7v4"></path>
        <line x1="8" y1="16" x2="8" y2="16"></line>
        <line x1="16" y1="16" x2="16" y2="16"></line>
      </svg>`
    }
  }

  private handleSelectAll(): void {
    this.selectionManager.selectAll(this.messages.length)
    this.updateCheckboxes()
  }

  private handleDeselectAll(): void {
    this.selectionManager.clearSelection()
    this.updateCheckboxes()
  }

  private updateCheckboxes(): void {
    if (!this.container) return

    const checkboxes = this.container.querySelectorAll<HTMLInputElement>(
      '.chat2note-preview-checkbox'
    )
    checkboxes.forEach((checkbox, index) => {
      checkbox.checked = this.selectionManager.isSelected(index)
    })
  }

  private handleConfirm(): void {
    const selectedIndices = this.selectionManager.getSelectedIndices()
    console.log('[PreviewCard] Confirm clicked, selected indices:', selectedIndices)

    // 先保存回调，再清理
    const confirmCallback = this.onConfirm

    document.body.style.overflow = ''
    this.hide()

    if (confirmCallback) {
      console.log('[PreviewCard] Calling onConfirm callback')
      confirmCallback(selectedIndices)
    } else {
      console.warn('[PreviewCard] onConfirm callback is null')
    }
  }

  private handleCancel(): void {
    console.log('[PreviewCard] Cancel clicked')

    // 先保存回调，再清理
    const cancelCallback = this.onCancel

    document.body.style.overflow = ''
    this.hide()

    if (cancelCallback) {
      cancelCallback()
    }
  }
}

export default defineContentScript({
  matches: [
    '*://chat.openai.com/*',
    '*://chatgpt.com/*',
    '*://claude.ai/*',
    '*://chat.deepseek.com/*',
    '*://gemini.google.com/*',
  ],
  main() {
    void (async () => {
      console.log('Chat2Note content script loaded')

      // 清理之前注入的节点和事件
      const previousCleanup = window.__chat2noteCleanup
      if (typeof previousCleanup === 'function') {
        try {
          previousCleanup()
        } catch (error) {
          console.error('Chat2Note: cleanup error from previous instance', error)
        }
      }

      const cleanupCallbacks: CleanupHandle[] = []
      const registerCleanup = (callback: CleanupHandle) => {
        cleanupCallbacks.push(callback)
      }
      const cleanup = () => {
        while (cleanupCallbacks.length > 0) {
          const callback = cleanupCallbacks.pop()
          if (!callback) continue
          try {
            callback()
          } catch (error) {
            console.error('Chat2Note: cleanup error', error)
          }
        }
        if (window.__chat2noteCleanup === cleanup) {
          delete window.__chat2noteCleanup
        }
      }
      window.__chat2noteCleanup = cleanup

      // 检查当前页面是否被支持
      if (!ParserRegistry.isCurrentPageSupported()) {
        console.log('Chat2Note: Current page is not supported')
        cleanup()
        return
      }

      const parser = ParserRegistry.getCurrentParser()
      if (!parser) {
        console.warn('Chat2Note: Unable to resolve parser for supported page')
        cleanup()
        return
      }

      const siteName = parser.getSiteName()
      console.log(`Chat2Note: Detected ${siteName} page`)

      const defaultExportOptions = await fetchDefaultExportOptions()
      const cachedDefaultOptions: ExportOptions = { ...defaultExportOptions }
      cachedDefaultOptions.scope = cachedDefaultOptions.scope ?? 'all'
      let currentScope: ExportOptions['scope'] = cachedDefaultOptions.scope ?? 'all'

      const selectionManager = new MessageSelectionManager()
      selectionManager.setScope(currentScope)
      registerCleanup(() => selectionManager.destroy())

      const previewCard = new MessagePreviewCard(selectionManager)
      registerCleanup(() => previewCard.hide())

      const styleContent = `
#${CONTAINER_ID} {
  position: fixed;
  top: 20px;
  right: 20px;
  z-index: 2147483647;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 8px;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
  color: var(--text-primary);
}

#${CONTAINER_ID} button {
  border: none;
  background: none;
  padding: 0;
  margin: 0;
  font: inherit;
  color: inherit;
  cursor: pointer;
}

#${CONTAINER_ID} .chat2note-main-button {
  width: 52px;
  height: 52px;
  border-radius: 50%;
  background: var(--accent-strong);
  color: var(--accent-contrast);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 12px 30px var(--shadow-soft);
  transition: transform 0.2s ease, box-shadow 0.2s ease, background 0.2s ease;
  position: relative;
  border: 1px solid var(--border-strong);
}

#${CONTAINER_ID} .chat2note-main-button:hover,
#${CONTAINER_ID} .chat2note-main-button:focus-visible {
  transform: translateY(-1px) scale(1.02);
  box-shadow: 0 16px 32px var(--shadow-strong);
}

#${CONTAINER_ID} .chat2note-main-button:active {
  transform: translateY(1px) scale(0.98);
  box-shadow: 0 10px 20px var(--shadow-soft);
}

#${CONTAINER_ID} .chat2note-main-svg {
  width: 26px;
  height: 26px;
}

#${CONTAINER_ID} .chat2note-options-panel {
  background: var(--bg-surface);
  color: var(--text-primary);
  border-radius: 14px;
  padding: 10px 8px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 160px;
  opacity: 0;
  transform: translateY(10px) scale(0.95);
  pointer-events: none;
  transition: opacity 0.2s ease, transform 0.2s ease;
  box-shadow: 0 15px 35px var(--shadow-soft);
  border: 1px solid var(--border-subtle);
  backdrop-filter: blur(6px);
}

#${CONTAINER_ID}.chat2note-open .chat2note-options-panel {
  opacity: 1;
  transform: translateY(0) scale(1);
  pointer-events: auto;
}

#${CONTAINER_ID} .chat2note-option-button {
  display: flex;
  align-items: center;
  gap: 8px;
  border-radius: 10px;
  padding: 8px 12px;
  color: var(--text-secondary);
  background: transparent;
  transition: background-color 0.2s ease, transform 0.2s ease, color 0.2s ease;
}

#${CONTAINER_ID} .chat2note-option-button:hover,
#${CONTAINER_ID} .chat2note-option-button:focus-visible {
  background: var(--interactive-hover);
  transform: translateX(-2px);
  color: var(--text-primary);
}

#${CONTAINER_ID} .chat2note-option-button:active {
  transform: translateX(0);
}

#${CONTAINER_ID} .chat2note-option-icon {
  font-size: 1.1rem;
  line-height: 1;
}

#${CONTAINER_ID} .chat2note-option-label {
  font-size: 0.95rem;
}

#${CONTAINER_ID} .chat2note-scope-group {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px;
  padding: 4px 4px 0;
}

#${CONTAINER_ID} .chat2note-scope-button {
  border-radius: 999px;
  border: 1px solid rgba(96, 165, 250, 0.35);
  background: rgba(59, 130, 246, 0.12);
  color: #bfdbfe;
  font-size: 0.78rem;
  padding: 6px 10px;
  transition: background 0.2s ease, color 0.2s ease, border-color 0.2s ease;
}

#${CONTAINER_ID} .chat2note-scope-button:hover,
#${CONTAINER_ID} .chat2note-scope-button:focus-visible {
  background: rgba(59, 130, 246, 0.24);
  border-color: rgba(96, 165, 250, 0.65);
}

#${CONTAINER_ID} .chat2note-scope-button-active {
  background: linear-gradient(135deg, rgba(14, 165, 233, 0.55), rgba(16, 185, 129, 0.55));
  border-color: rgba(16, 185, 129, 0.9);
  color: #ecfeff;
}

#${CONTAINER_ID} .chat2note-sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}

/* 预览卡片样式 */
.chat2note-preview-modal {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 2147483647;
  display: flex;
  align-items: center;
  justify-content: center;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Helvetica Neue', sans-serif;
}

.chat2note-preview-backdrop {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.65);
  backdrop-filter: blur(4px);
}

.chat2note-preview-card {
  position: relative;
  width: 90%;
  max-width: 700px;
  max-height: 85vh;
  background: #1e293b;
  border-radius: 16px;
  box-shadow: 0 24px 48px rgba(0, 0, 0, 0.5);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border: 1px solid rgba(148, 163, 184, 0.2);
}

.chat2note-preview-header {
  padding: 20px 24px 16px;
  border-bottom: 1px solid rgba(148, 163, 184, 0.15);
  background: linear-gradient(135deg, rgba(14, 165, 233, 0.08), rgba(16, 185, 129, 0.08));
}

.chat2note-preview-title {
  margin: 0;
  font-size: 1.25rem;
  font-weight: 600;
  color: #f1f5f9;
}

.chat2note-preview-toolbar {
  padding: 12px 24px;
  display: flex;
  gap: 8px;
  border-bottom: 1px solid rgba(148, 163, 184, 0.15);
  background: rgba(15, 23, 42, 0.4);
}

.chat2note-preview-toolbar-btn {
  padding: 6px 12px;
  border-radius: 8px;
  border: 1px solid rgba(96, 165, 250, 0.35);
  background: rgba(59, 130, 246, 0.12);
  color: #bfdbfe;
  font-size: 0.875rem;
  cursor: pointer;
  transition: all 0.2s ease;
}

.chat2note-preview-toolbar-btn:hover {
  background: rgba(59, 130, 246, 0.24);
  border-color: rgba(96, 165, 250, 0.65);
}

.chat2note-preview-messages {
  flex: 1;
  overflow-y: auto;
  padding: 16px 24px;
  min-height: 200px;
}

.chat2note-preview-message-item {
  display: flex;
  gap: 12px;
  padding: 12px;
  margin-bottom: 12px;
  border-radius: 12px;
  border: 1px solid rgba(148, 163, 184, 0.15);
  background: rgba(30, 41, 59, 0.5);
  transition: all 0.2s ease;
}

.chat2note-preview-message-item:hover {
  background: rgba(30, 41, 59, 0.8);
  border-color: rgba(148, 163, 184, 0.25);
}

.chat2note-preview-checkbox {
  width: 20px;
  height: 20px;
  margin-top: 4px;
  accent-color: #10b981;
  cursor: pointer;
  flex-shrink: 0;
}

.chat2note-preview-message-main {
  flex: 1;
  min-width: 0;
}

.chat2note-preview-message-header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}

.chat2note-preview-role-icon {
  width: 18px;
  height: 18px;
  flex-shrink: 0;
}

.chat2note-preview-role-icon svg {
  width: 100%;
  height: 100%;
}

.chat2note-preview-role-user {
  color: #60a5fa;
}

.chat2note-preview-role-assistant {
  color: #10b981;
}

.chat2note-preview-role-label {
  font-size: 0.875rem;
  font-weight: 600;
  color: #cbd5e1;
}

.chat2note-preview-timestamp {
  margin-left: auto;
  font-size: 0.75rem;
  color: #94a3b8;
}

.chat2note-preview-message-content {
  color: #e2e8f0;
}

.chat2note-preview-content-text {
  font-size: 0.875rem;
  line-height: 1.6;
  white-space: pre-wrap;
  word-break: break-word;
  margin-bottom: 8px;
}

.chat2note-preview-toggle-btn {
  padding: 4px 10px;
  border-radius: 6px;
  border: 1px solid rgba(148, 163, 184, 0.25);
  background: rgba(51, 65, 85, 0.6);
  color: #94a3b8;
  font-size: 0.75rem;
  cursor: pointer;
  transition: all 0.2s ease;
}

.chat2note-preview-toggle-btn:hover {
  background: rgba(71, 85, 105, 0.8);
  color: #cbd5e1;
  border-color: rgba(148, 163, 184, 0.4);
}

.chat2note-preview-footer {
  padding: 16px 24px;
  border-top: 1px solid rgba(148, 163, 184, 0.15);
  display: flex;
  gap: 12px;
  justify-content: flex-end;
  background: rgba(15, 23, 42, 0.4);
}

.chat2note-preview-btn {
  padding: 10px 20px;
  border-radius: 10px;
  font-size: 0.875rem;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s ease;
  border: none;
}

.chat2note-preview-btn-cancel {
  background: rgba(71, 85, 105, 0.5);
  color: #cbd5e1;
  border: 1px solid rgba(148, 163, 184, 0.3);
}

.chat2note-preview-btn-cancel:hover {
  background: rgba(71, 85, 105, 0.8);
  border-color: rgba(148, 163, 184, 0.5);
}

.chat2note-preview-btn-confirm {
  background: linear-gradient(135deg, #0ea5e9, #10b981);
  color: #ffffff;
  border: 1px solid rgba(16, 185, 129, 0.5);
}

.chat2note-preview-btn-confirm:hover {
  box-shadow: 0 8px 16px rgba(16, 185, 129, 0.3);
  transform: translateY(-1px);
}

@media (prefers-reduced-motion: reduce) {
  #${CONTAINER_ID} .chat2note-main-button,
  #${CONTAINER_ID} .chat2note-options-panel,
  #${CONTAINER_ID} .chat2note-option-button {
    transition: none;
  }
}
      `

      const existingStyle = document.getElementById(DEFAULT_STYLE_ID)
      if (existingStyle) {
        existingStyle.remove()
      }

      const styleElement = document.createElement('style')
      styleElement.id = DEFAULT_STYLE_ID
      styleElement.textContent = styleContent
      document.head.appendChild(styleElement)
      registerCleanup(() => {
        if (styleElement.parentNode) {
          styleElement.parentNode.removeChild(styleElement)
        }
      })

      const container = document.createElement('div')
      container.id = CONTAINER_ID
      container.className = 'chat2note-export'
      container.setAttribute('role', 'region')
      container.setAttribute('aria-label', `Chat2Note export controls for ${siteName}`)

      const storedConfig = await configStorage.getConfig()
      const themePreference = storedConfig?.appearance?.theme ?? DEFAULT_CONFIG.appearance.theme
      let disposeTheme = applyThemePreference(themePreference, container, {
        onResolved: resolved => {
          applyThemeTokens(container, resolved)
          container.style.colorScheme = resolved
        },
      })
      registerCleanup(() => disposeTheme())

      const handleThemeStorageChange = (
        changes: { [key: string]: chrome.storage.StorageChange },
        areaName: string
      ) => {
        if (areaName !== 'sync') return
        const updated = changes[CONFIG_STORAGE_KEY]?.newValue
        if (!updated) return

        try {
          const migrated = migrateConfig(updated)
          disposeTheme()
          disposeTheme = applyThemePreference(migrated.appearance.theme, container, {
            onResolved: resolved => {
              applyThemeTokens(container, resolved)
              container.style.colorScheme = resolved
            },
          })
        } catch (error) {
          console.error('Chat2Note: failed to apply updated theme', error)
        }
      }

      chrome.storage.onChanged.addListener(handleThemeStorageChange)
      registerCleanup(() => chrome.storage.onChanged.removeListener(handleThemeStorageChange))

      const mainButton = document.createElement('button')
      mainButton.type = 'button'
      mainButton.className = 'chat2note-main-button'
      mainButton.title = '导出当前对话'
      mainButton.setAttribute('aria-label', '导出当前对话')
      const mainButtonIcon = `
<svg class="chat2note-main-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="M12 3v12"></path>
  <path d="M8 11l4 4 4-4"></path>
  <path d="M5 17h14"></path>
</svg>`
      mainButton.innerHTML = `${mainButtonIcon}<span class="chat2note-sr-only">导出当前对话</span>`

      const optionsPanel = document.createElement('div')
      optionsPanel.className = 'chat2note-options-panel'
      optionsPanel.setAttribute('role', 'menu')
      optionsPanel.setAttribute('aria-hidden', 'true')

      let isPanelOpen = false
      const openPanel = () => {
        if (isPanelOpen) return
        isPanelOpen = true
        container.classList.add('chat2note-open')
        optionsPanel.setAttribute('aria-hidden', 'false')
      }
      const closePanel = () => {
        if (!isPanelOpen) return
        isPanelOpen = false
        container.classList.remove('chat2note-open')
        optionsPanel.setAttribute('aria-hidden', 'true')
      }

      const getConversation = async (): Promise<{
        conversation: ChatConversation | null
        error?: string
      }> => {
        try {
          const conversation = await parser.extractConversation()
          if (!conversation) {
            const errorMessage = 'No conversation found on ' + siteName + ' page'
            notificationBoard.error(errorMessage)
            return { conversation: null, error: errorMessage }
          }

          return { conversation }
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Unknown error'
          const errorMessage = 'Failed to extract conversation: ' + message
          notificationBoard.error(errorMessage)
          return { conversation: null, error: errorMessage }
        }
      }

      const sendExportRequest = async (conversation: ChatConversation, options: ExportOptions) => {
        return chrome.runtime.sendMessage({
          type: 'EXPORT_CONVERSATION',
          data: conversation,
          options,
          site: siteName,
        })
      }

      const scopeToggleGroup = document.createElement('div')
      scopeToggleGroup.className = 'chat2note-scope-group'

      const scopeButtons: Record<'all' | 'selected', HTMLButtonElement> = {
        all: document.createElement('button'),
        selected: document.createElement('button'),
      }

      const createScopeButton = (
        scope: ExportOptions['scope'],
        label: string
      ): HTMLButtonElement => {
        const button = document.createElement('button')
        button.type = 'button'
        button.className = 'chat2note-scope-button'
        button.textContent = label
        button.addEventListener('click', event => {
          event.preventDefault()
          if (currentScope === scope) {
            return
          }
          currentScope = scope ?? 'all'
          selectionManager.setScope(currentScope)
          updateScopeButtons()
        })
        return button
      }

      scopeButtons.all = createScopeButton('all', '整段导出')
      scopeButtons.selected = createScopeButton('selected', '仅导出所选')

      scopeToggleGroup.appendChild(scopeButtons.all)
      scopeToggleGroup.appendChild(scopeButtons.selected)

      optionsPanel.appendChild(scopeToggleGroup)

      const updateScopeButtons = () => {
        ;(['all', 'selected'] as const).forEach(scope => {
          const button = scopeButtons[scope]
          button.classList.toggle('chat2note-scope-button-active', currentScope === scope)
        })
      }

      updateScopeButtons()

      const prepareExportPayload = async (
        overrides?: Partial<ExportOptions>
      ): Promise<
        | {
            payload: { conversation: ChatConversation; options: ExportOptions }
            error?: undefined
          }
        | { payload?: undefined; error: string }
      > => {
        const resolvedScope = overrides?.scope ?? currentScope
        selectionManager.setScope(resolvedScope)
        currentScope = resolvedScope ?? 'all'
        updateScopeButtons()

        const { conversation, error } = await getConversation()
        if (!conversation) {
          return { error: error ?? 'No conversation available' }
        }

        let conversationToExport = conversation
        if (resolvedScope === 'selected') {
          // 在"仅导出所选"模式下，使用已选择的消息或返回错误
          if (!selectionManager.hasSelection()) {
            const message = '请选择至少一条消息后再导出'
            notificationBoard.info(message)
            return { error: message }
          }
          conversationToExport = selectionManager.filterConversation(conversation)
          if (!conversationToExport.messages.length) {
            const message = '选中的消息无法导出，请重新选择'
            notificationBoard.error(message)
            return { error: message }
          }
        }

        const resolvedOptions: ExportOptions = {
          ...cachedDefaultOptions,
          scope: resolvedScope,
          ...overrides,
        }

        if (resolvedOptions.target === 'obsidian') {
          resolvedOptions.format = 'markdown'
        }

        if (typeof resolvedOptions.includeMetadata !== 'boolean') {
          resolvedOptions.includeMetadata = cachedDefaultOptions.includeMetadata ?? true
        }

        currentScope = resolvedOptions.scope ?? 'all'
        cachedDefaultOptions.scope = currentScope
        updateScopeButtons()

        return {
          payload: {
            conversation: conversationToExport,
            options: resolvedOptions,
          },
        }
      }

      const runExportFlow = async (overrides?: Partial<ExportOptions>) => {
        const resolvedScope = overrides?.scope ?? currentScope

        // 获取对话数据
        const { conversation, error } = await getConversation()
        if (!conversation) {
          const message = error ?? 'No conversation available'
          notificationBoard.error(message)
          return
        }

        // 如果是"仅导出所选"模式，显示预览卡片
        if (resolvedScope === 'selected') {
          console.log(
            '[Export] Showing preview card with',
            conversation.messages.length,
            'messages'
          )
          previewCard.show(
            conversation.messages,
            async selectedIndices => {
              console.log('[Export] Preview card confirmed with indices:', selectedIndices)
              // 用户确认后执行导出
              if (selectedIndices.length === 0) {
                notificationBoard.info('请选择至少一条消息后再导出')
                return
              }

              // 过滤选中的消息
              const filteredMessages = conversation.messages.filter((_, index) =>
                selectedIndices.includes(index)
              )

              console.log('[Export] Filtered messages count:', filteredMessages.length)

              const conversationToExport: ChatConversation = {
                ...conversation,
                messages: filteredMessages,
              }

              const options: ExportOptions = {
                ...cachedDefaultOptions,
                scope: 'selected',
                ...overrides,
              }

              if (options.target === 'obsidian') {
                options.format = 'markdown'
              }

              if (typeof options.includeMetadata !== 'boolean') {
                options.includeMetadata = cachedDefaultOptions.includeMetadata ?? true
              }

              console.log('[' + siteName + '] Extracted conversation:', conversationToExport)
              console.log('[' + siteName + '] Export options:', options)
              const progressNotice = notificationBoard.progress(t('notification_exporting'))

              try {
                console.log('[Export] Sending export request...')
                const response = await sendExportRequest(conversationToExport, options)
                console.log('[Export] Export response:', response)

                if (response?.success) {
                  const message = response.result?.message ?? 'Conversation exported successfully'
                  progressNotice.success(message)
                } else {
                  const errorMessage = response?.result?.error ?? t('notification_export_failed')
                  progressNotice.error(errorMessage, { dismissible: true })
                }
              } catch (error) {
                console.error('[Export] Export error:', error)
                const message = error instanceof Error ? error.message : 'Unknown error'
                progressNotice.error(t('notification_export_failed') + ': ' + message, {
                  dismissible: true,
                })
              }
            },
            () => {
              // 用户取消
              console.log('[' + siteName + '] Export cancelled by user')
            }
          )
        } else {
          // "整段导出"模式，直接导出
          const preparation = await prepareExportPayload(overrides)
          if (!preparation?.payload) {
            return
          }

          const { conversation: conversationToExport, options } = preparation.payload

          console.log('[' + siteName + '] Extracted conversation:', conversationToExport)
          const progressNotice = notificationBoard.progress(t('notification_exporting'))

          try {
            const response = await sendExportRequest(conversationToExport, options)

            if (response?.success) {
              const message = response.result?.message ?? 'Conversation exported successfully'
              progressNotice.success(message)
            } else {
              const errorMessage = response?.result?.error ?? t('notification_export_failed')
              progressNotice.error(errorMessage, { dismissible: true })
            }
          } catch (error) {
            const message = error instanceof Error ? error.message : 'Unknown error'
            progressNotice.error(t('notification_export_failed') + ': ' + message, {
              dismissible: true,
            })
          }
        }
      }

      // 创建SVG图标的辅助函数，提供更优雅的解决方案
      const createIcon = (type: 'local' | 'notion' | 'clipboard' | 'obsidian') => {
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
        svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
        svg.setAttribute('width', '16')
        svg.setAttribute('height', '16')
        svg.setAttribute('viewBox', '0 0 24 24')
        svg.setAttribute('fill', 'none')
        svg.setAttribute('stroke', 'currentColor')
        svg.setAttribute('stroke-width', '2')
        svg.setAttribute('stroke-linecap', 'round')
        svg.setAttribute('stroke-linejoin', 'round')
        svg.classList.add('chat2note-option-icon')

        // 根据类型添加对应的路径
        const paths = {
          local:
            'M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.93a2 2 0 0 1-1.66-.9l-.82-1.2A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13c0 1.1.9 2 2 2Z',
          notion:
            'M2 6h2M2 10h2M2 14h2M2 18h2M6 6h12a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6M6 10h12M6 14h8',
          clipboard:
            'M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2v10c0 1.1-.9 2-2 2Zm14-12H8v12h10V4Z',
          obsidian:
            'M5 4a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1V5a1 1 0 0 0-1-1Zm3.5 3.5a.5.5 0 1 1 1 0 .5.5 0 0 1-1 0Zm7 0a.5.5 0 1 1 1 0 .5.5 0 0 1-1 0Zm-7 9a.5.5 0 1 1 1 0 .5.5 0 0 1-1 0Zm7 0a.5.5 0 1 1 1 0 .5.5 0 0 1-1 0ZM12 10.5l2.5-2.5 2.5 2.5-2.5 2.5Z',
        }

        const path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
        path.setAttribute('d', paths[type])
        svg.appendChild(path)

        return svg
      }

      EXPORT_TARGETS.forEach((target: ExportTargetDefinition) => {
        const optionButton = document.createElement('button')
        optionButton.type = 'button'
        optionButton.className = 'chat2note-option-button'
        optionButton.setAttribute('role', 'menuitem')
        optionButton.setAttribute('data-target', target.type)
        optionButton.setAttribute('aria-label', t('aria_export_to', [target.label]))

        // 动态创建图标元素，而不是使用innerHTML字符串
        const iconContainer = document.createElement('span')
        iconContainer.className = 'chat2note-option-icon'
        iconContainer.setAttribute('aria-hidden', 'true')
        iconContainer.appendChild(createIcon(target.type))

        const label = document.createElement('span')
        label.className = 'chat2note-option-label'
        label.textContent = target.label

        optionButton.appendChild(iconContainer)
        optionButton.appendChild(label)
        optionButton.addEventListener('click', event => {
          event.preventDefault()
          closePanel()
          void runExportFlow({ target: target.type })
        })
        optionButton.addEventListener('keydown', event => {
          if (event.key === 'Escape') {
            event.preventDefault()
            closePanel()
            mainButton.focus()
          }
        })
        optionsPanel.appendChild(optionButton)
      })

      const handleMainClick = () => {
        closePanel()
        void runExportFlow()
      }
      mainButton.addEventListener('click', handleMainClick)
      registerCleanup(() => mainButton.removeEventListener('click', handleMainClick))

      const handleMainKeyDown = (event: KeyboardEvent) => {
        if (event.key === 'ArrowDown') {
          event.preventDefault()
          openPanel()
          const firstOption = optionsPanel.querySelector<HTMLButtonElement>('button')
          firstOption?.focus()
        } else if (event.key === 'Escape') {
          event.preventDefault()
          closePanel()
        }
      }
      mainButton.addEventListener('keydown', handleMainKeyDown)
      registerCleanup(() => mainButton.removeEventListener('keydown', handleMainKeyDown))

      // 只在主按钮上触发打开，但在整个容器上保持打开状态
      const handleMainButtonMouseEnter = () => openPanel()
      const handleContainerMouseLeave = () => closePanel()
      mainButton.addEventListener('mouseenter', handleMainButtonMouseEnter)
      container.addEventListener('mouseleave', handleContainerMouseLeave)
      registerCleanup(() => {
        mainButton.removeEventListener('mouseenter', handleMainButtonMouseEnter)
        container.removeEventListener('mouseleave', handleContainerMouseLeave)
      })

      const handleFocusIn = () => openPanel()
      const handleFocusOut = (event: FocusEvent) => {
        const nextTarget = event.relatedTarget as Node | null
        if (nextTarget && container.contains(nextTarget)) {
          return
        }
        closePanel()
      }
      container.addEventListener('focusin', handleFocusIn)
      container.addEventListener('focusout', handleFocusOut)
      registerCleanup(() => {
        container.removeEventListener('focusin', handleFocusIn)
        container.removeEventListener('focusout', handleFocusOut)
      })

      const outsideClickHandler = (event: MouseEvent) => {
        const target = event.target as Node | null
        if (!target || !container.contains(target)) {
          closePanel()
        }
      }
      document.addEventListener('mousedown', outsideClickHandler, true)
      registerCleanup(() => document.removeEventListener('mousedown', outsideClickHandler, true))

      const escHandler = (event: KeyboardEvent) => {
        if (event.key === 'Escape') {
          closePanel()
        }
      }
      document.addEventListener('keydown', escHandler)
      registerCleanup(() => document.removeEventListener('keydown', escHandler))

      container.appendChild(mainButton)
      container.appendChild(optionsPanel)
      document.body.appendChild(container)
      registerCleanup(() => {
        if (container.parentNode) {
          container.parentNode.removeChild(container)
        }
      })

      const messageListener = (
        message: unknown,
        sender: chrome.runtime.MessageSender,
        sendResponse: (response: unknown) => void
      ) => {
        const handleRequest = async (overrides?: Partial<ExportOptions>) => {
          try {
            const preparation = await prepareExportPayload(overrides)
            if (!preparation?.payload) {
              const errorMessage = preparation?.error ?? 'Export aborted'
              sendResponse({ success: false, result: { success: false, error: errorMessage } })
              return
            }

            const { conversation, options } = preparation.payload
            const response = await sendExportRequest(conversation, options)
            sendResponse(response)
          } catch (err) {
            const messageText = err instanceof Error ? err.message : 'Unknown error'
            notificationBoard.error(t('notification_export_failed') + ': ' + messageText)
            sendResponse({ success: false, error: messageText })
          }
        }

        // 处理剪切板导出 - 在content script中执行实际的剪切板操作
        const handleClipboardExport = async (content: string) => {
          try {
            // 在content script中使用DOM操作复制到剪切板
            const textArea = document.createElement('textarea')
            textArea.value = content
            textArea.style.position = 'fixed'
            textArea.style.left = '-999999px'
            textArea.style.top = '-999999px'
            document.body.appendChild(textArea)
            textArea.select()

            // 尝试复制
            const success = document.execCommand('copy')
            document.body.removeChild(textArea)

            if (success) {
              sendResponse({ success: true })
            } else {
              // 如果execCommand失败，尝试使用Clipboard API
              if (navigator.clipboard) {
                await navigator.clipboard.writeText(content)
                sendResponse({ success: true })
              } else {
                sendResponse({ success: false, error: 'Both clipboard methods failed' })
              }
            }
          } catch (error) {
            const messageText = error instanceof Error ? error.message : 'Unknown clipboard error'
            sendResponse({ success: false, error: messageText })
          }
        }

        if ((message as any).type === 'HANDLE_CLIPBOARD_EXPORT') {
          handleClipboardExport((message as any).content as string)
          return true
        }

        if ((message as any).type === 'EXPORT_FROM_POPUP') {
          handleRequest((message as any).options as Partial<ExportOptions> | undefined)
          return true
        }

        if ((message as any).type === 'EXPORT_FROM_CONTEXT_MENU') {
          handleRequest()
          return true
        }

        return false
      }
      chrome.runtime.onMessage.addListener(messageListener)
      registerCleanup(() => chrome.runtime.onMessage.removeListener(messageListener))

      console.log(`Chat2Note: Initialized for ${siteName} with floating export controls`)
    })()
  },
})
