import { ParserRegistry } from '../src/content-scripts/parsers/registry'
import { IChatParser } from '../src/content-scripts/parsers/interface'
import { notificationBoard } from '../src/services/notification-board'
import { DEFAULT_CONFIG } from '../src/config/defaults'
import { EXPORT_TARGETS, type ExportTargetDefinition } from '../src/config/ui-constants'
import { ExportOptions } from '../src/types/export'
import { ChatConversation } from '../src/types/chat'
import { configStorage, CONFIG_STORAGE_KEY } from '../src/config/storage'
import { migrateConfig } from '../src/config/serializer'
import { applyThemePreference, applyThemeTokens } from '../src/utils/theme'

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

type SelectionChangeHandler = (selectedCount: number) => void

interface ContainerMeta {
  wrapper: HTMLElement
  checkbox: HTMLInputElement
  cleanup: Array<() => void>
}

class MessageSelectionManager {
  private parser: IChatParser
  private containers: Element[] = []
  private containerMeta = new Map<Element, ContainerMeta>()
  private selectedContainers = new Set<Element>()
  private scope: ExportOptions['scope'] = 'all'
  private selectionChangeHandlers = new Set<SelectionChangeHandler>()

  constructor(parser: IChatParser) {
    this.parser = parser
    this.syncContainers()
  }

  setScope(scope: ExportOptions['scope'] = 'all'): void {
    const nextScope = scope ?? 'all'
    if (this.scope === nextScope) {
      this.updateSelectorVisibility()
      return
    }

    this.scope = nextScope

    if (this.scope === 'all') {
      this.clearSelection()
    }

    this.updateSelectorVisibility()
  }

  getScope(): ExportOptions['scope'] {
    return this.scope ?? 'all'
  }

  syncContainers(): void {
    const containers = this.parser.getMessageContainers() ?? []
    const nextContainers = Array.from(containers)
    const nextSet = new Set(nextContainers)

    for (const [container, meta] of this.containerMeta.entries()) {
      if (!nextSet.has(container)) {
        this.detachContainer(container, meta)
        this.selectedContainers.delete(container)
        this.containerMeta.delete(container)
      }
    }

    nextContainers.forEach((container, index) => {
      this.attachContainer(container, index)
    })

    this.containers = nextContainers
    this.updateSelectorVisibility()
  }

  clearSelection(): void {
    if (!this.selectedContainers.size) {
      this.emitSelectionChange()
      return
    }

    for (const container of Array.from(this.selectedContainers)) {
      this.updateContainerSelection(container, false)
    }

    this.emitSelectionChange()
  }

  hasSelection(): boolean {
    return this.selectedContainers.size > 0
  }

  getSelectedCount(): number {
    return this.selectedContainers.size
  }

  onSelectionChange(handler: SelectionChangeHandler): () => void {
    this.selectionChangeHandlers.add(handler)
    handler(this.getSelectedCount())
    return () => {
      this.selectionChangeHandlers.delete(handler)
    }
  }

  filterConversation(conversation: ChatConversation): ChatConversation {
    if ((this.scope ?? 'all') !== 'selected') {
      return conversation
    }

    this.syncContainers()

    const selectedMessageIndices = new Set<number>()
    for (const container of this.selectedContainers) {
      const indexAttr = container.getAttribute?.('data-chat2note-message-index')
      if (!indexAttr) continue
      const parsed = Number.parseInt(indexAttr, 10)
      if (!Number.isNaN(parsed)) {
        selectedMessageIndices.add(parsed)
      }
    }

    if (!selectedMessageIndices.size) {
      return { ...conversation, messages: [] }
    }

    const filteredMessages = conversation.messages.filter((_, index) =>
      selectedMessageIndices.has(index)
    )

    return { ...conversation, messages: filteredMessages }
  }

  destroy(): void {
    for (const [container, meta] of this.containerMeta.entries()) {
      this.detachContainer(container, meta)
    }
    this.containerMeta.clear()
    this.selectedContainers.clear()
    this.containers = []
    this.selectionChangeHandlers.clear()
  }

  private attachContainer(container: Element, index: number): void {
    if (!(container instanceof HTMLElement)) {
      return
    }

    let meta = this.containerMeta.get(container)
    if (!meta) {
      container.classList.add('chat2note-message-selectable')
      const wrapper = document.createElement('label')
      wrapper.className = 'chat2note-selection-toggle'
      wrapper.setAttribute('data-chat2note-selector', 'true')

      const checkbox = document.createElement('input')
      checkbox.type = 'checkbox'
      checkbox.className = 'chat2note-selection-checkbox'
      checkbox.tabIndex = -1

      const stopPropagation = (event: Event) => {
        event.stopPropagation()
      }

      const handleChange = () => {
        this.updateContainerSelection(container, checkbox.checked, false)
        this.emitSelectionChange()
      }

      wrapper.addEventListener('click', stopPropagation)
      checkbox.addEventListener('click', stopPropagation)
      checkbox.addEventListener('change', handleChange)

      wrapper.appendChild(checkbox)
      container.insertAdjacentElement('afterbegin', wrapper)

      meta = {
        wrapper,
        checkbox,
        cleanup: [
          () => wrapper.removeEventListener('click', stopPropagation),
          () => checkbox.removeEventListener('click', stopPropagation),
          () => checkbox.removeEventListener('change', handleChange),
        ],
      }
      this.containerMeta.set(container, meta)
    }

    container.setAttribute('data-chat2note-container-index', index.toString())

    const isSelected = this.selectedContainers.has(container)
    this.updateContainerSelection(container, isSelected)
  }

  private detachContainer(container: Element, meta: ContainerMeta): void {
    if (container instanceof HTMLElement) {
      container.classList.remove(
        'chat2note-message-selectable',
        'chat2note-selection-enabled',
        'chat2note-message-selected'
      )
      container.removeAttribute('data-chat2note-container-index')
    }

    meta.cleanup.forEach(cleanup => {
      try {
        cleanup()
      } catch (error) {
        console.warn('Chat2Note: Failed to cleanup selection listener', error)
      }
    })

    meta.wrapper.remove()
  }

  private updateContainerSelection(
    container: Element,
    selected: boolean,
    syncCheckbox = true
  ): void {
    if (selected) {
      this.selectedContainers.add(container)
    } else {
      this.selectedContainers.delete(container)
    }

    if (container instanceof HTMLElement) {
      container.classList.toggle('chat2note-message-selected', selected)
    }

    if (!syncCheckbox) {
      return
    }

    const meta = this.containerMeta.get(container)
    if (meta) {
      meta.checkbox.checked = selected
    }
  }

  private updateSelectorVisibility(): void {
    const showSelectors = (this.scope ?? 'all') === 'selected'
    for (const [container, meta] of this.containerMeta.entries()) {
      if (container instanceof HTMLElement) {
        container.classList.toggle('chat2note-selection-enabled', showSelectors)
      }

      meta.wrapper.classList.toggle('chat2note-selection-toggle-visible', showSelectors)
      meta.checkbox.tabIndex = showSelectors ? 0 : -1
      if (!showSelectors) {
        meta.checkbox.checked = this.selectedContainers.has(container)
      }
    }
  }

  private emitSelectionChange(): void {
    const count = this.getSelectedCount()
    for (const handler of this.selectionChangeHandlers) {
      try {
        handler(count)
      } catch (error) {
        console.warn('Chat2Note: Selection change handler failed', error)
      }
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

      const selectionManager = new MessageSelectionManager(parser)
      selectionManager.setScope(currentScope)
      registerCleanup(() => selectionManager.destroy())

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

#${CONTAINER_ID} .chat2note-clear-selection {
  margin-top: 6px;
  width: 100%;
  border-radius: 10px;
  background: rgba(15, 23, 42, 0.58);
  color: rgba(226, 232, 240, 0.86);
  font-size: 0.78rem;
  padding: 6px 10px;
  border: 1px solid rgba(148, 163, 184, 0.22);
  transition: background 0.2s ease, color 0.2s ease, border-color 0.2s ease;
}

#${CONTAINER_ID} .chat2note-clear-selection:not(:disabled):hover,
#${CONTAINER_ID} .chat2note-clear-selection:not(:disabled):focus-visible {
  background: rgba(30, 64, 175, 0.38);
  border-color: rgba(96, 165, 250, 0.65);
  color: #f8fafc;
}

#${CONTAINER_ID} .chat2note-clear-selection:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

#${CONTAINER_ID} .chat2note-clear-selection:disabled:hover {
  background: rgba(15, 23, 42, 0.58);
  border-color: rgba(148, 163, 184, 0.22);
}

.chat2note-message-selectable {
  position: relative;
  transition: box-shadow 0.2s ease, transform 0.2s ease;
}

.chat2note-message-selectable.chat2note-selection-enabled:hover {
  box-shadow: 0 0 0 1px rgba(59, 130, 246, 0.28);
}

.chat2note-message-selected {
  box-shadow: 0 0 0 2px rgba(16, 185, 129, 0.65) !important;
  border-radius: 12px;
}

.chat2note-selection-toggle {
  position: absolute;
  top: 12px;
  left: 12px;
  display: none;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border-radius: 999px;
  background: rgba(17, 24, 39, 0.82);
  box-shadow: 0 12px 28px rgba(15, 23, 42, 0.35);
  z-index: 2147483646;
}

.chat2note-selection-toggle-visible {
  display: flex;
}

.chat2note-selection-checkbox {
  width: 18px;
  height: 18px;
  accent-color: #10b981;
  cursor: pointer;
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
          selectionManager.syncContainers()
          updateScopeButtons()
          updateClearSelectionState()
        })
        return button
      }

      scopeButtons.all = createScopeButton('all', '整段导出')
      scopeButtons.selected = createScopeButton('selected', '仅导出所选')

      scopeToggleGroup.appendChild(scopeButtons.all)
      scopeToggleGroup.appendChild(scopeButtons.selected)

      const clearSelectionButton = document.createElement('button')
      clearSelectionButton.type = 'button'
      clearSelectionButton.className = 'chat2note-clear-selection'
      clearSelectionButton.textContent = '清空选择'
      clearSelectionButton.addEventListener('click', event => {
        event.preventDefault()
        selectionManager.clearSelection()
        updateClearSelectionState()
      })

      optionsPanel.appendChild(scopeToggleGroup)
      optionsPanel.appendChild(clearSelectionButton)

      const updateScopeButtons = () => {
        ;(['all', 'selected'] as const).forEach(scope => {
          const button = scopeButtons[scope]
          button.classList.toggle('chat2note-scope-button-active', currentScope === scope)
        })
      }

      const updateClearSelectionState = () => {
        clearSelectionButton.disabled =
          currentScope !== 'selected' || !selectionManager.hasSelection()
      }

      const detachSelectionChange = selectionManager.onSelectionChange(() => {
        updateClearSelectionState()
      })
      registerCleanup(detachSelectionChange)

      updateScopeButtons()
      updateClearSelectionState()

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
        selectionManager.syncContainers()
        currentScope = resolvedScope ?? 'all'
        updateScopeButtons()
        updateClearSelectionState()

        const { conversation, error } = await getConversation()
        if (!conversation) {
          return { error: error ?? 'No conversation available' }
        }

        let conversationToExport = conversation
        if (resolvedScope === 'selected') {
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

        if (typeof resolvedOptions.includeMetadata !== 'boolean') {
          resolvedOptions.includeMetadata = cachedDefaultOptions.includeMetadata ?? true
        }

        currentScope = resolvedOptions.scope ?? 'all'
        cachedDefaultOptions.scope = currentScope
        updateScopeButtons()
        updateClearSelectionState()

        return {
          payload: {
            conversation: conversationToExport,
            options: resolvedOptions,
          },
        }
      }

      const runExportFlow = async (overrides?: Partial<ExportOptions>) => {
        const preparation = await prepareExportPayload(overrides)
        if (!preparation?.payload) {
          return
        }

        const { conversation, options } = preparation.payload

        console.log('[' + siteName + '] Extracted conversation:', conversation)
        const progressNotice = notificationBoard.progress(
          'Exporting conversation from ' + siteName + '...'
        )

        try {
          const response = await sendExportRequest(conversation, options)

          if (response?.success) {
            const message = response.result?.message ?? 'Conversation exported successfully'
            progressNotice.success(message)
          } else {
            const errorMessage = response?.result?.error ?? 'Export failed'
            progressNotice.error(errorMessage, { dismissible: true })
          }
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Unknown error'
          progressNotice.error('Export failed: ' + message, { dismissible: true })
        }
      }

      // 创建SVG图标的辅助函数，提供更优雅的解决方案
      const createIcon = (type: 'local' | 'notion' | 'clipboard') => {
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
        optionButton.setAttribute('aria-label', `导出到 ${target.label}`)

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
        message: any,
        sender: chrome.runtime.MessageSender,
        sendResponse: (response: any) => void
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
            notificationBoard.error('Export failed: ' + messageText)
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

        if (message.type === 'HANDLE_CLIPBOARD_EXPORT') {
          handleClipboardExport(message.content as string)
          return true
        }

        if (message.type === 'EXPORT_FROM_POPUP') {
          handleRequest(message.options as Partial<ExportOptions> | undefined)
          return true
        }

        if (message.type === 'EXPORT_FROM_CONTEXT_MENU') {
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
