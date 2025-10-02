/**
 * Generate CSS styles for the Chat2Note export UI
 * @param containerId - The ID of the main container element
 * @returns CSS string
 */
export function generateStyles(containerId: string): string {
  return `
#${containerId} {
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

#${containerId} button {
  border: none;
  background: none;
  padding: 0;
  margin: 0;
  font: inherit;
  color: inherit;
  cursor: pointer;
}

#${containerId} .chat2note-main-button {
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

#${containerId} .chat2note-main-button:hover,
#${containerId} .chat2note-main-button:focus-visible {
  transform: translateY(-1px) scale(1.02);
  box-shadow: 0 16px 32px var(--shadow-strong);
}

#${containerId} .chat2note-main-button:active {
  transform: translateY(1px) scale(0.98);
  box-shadow: 0 10px 20px var(--shadow-soft);
}

#${containerId} .chat2note-main-svg {
  width: 26px;
  height: 26px;
}

#${containerId} .chat2note-options-panel {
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

#${containerId}.chat2note-open .chat2note-options-panel {
  opacity: 1;
  transform: translateY(0) scale(1);
  pointer-events: auto;
}

#${containerId} .chat2note-option-button {
  display: flex;
  align-items: center;
  gap: 8px;
  border-radius: 10px;
  padding: 8px 12px;
  color: var(--text-secondary);
  background: transparent;
  transition: background-color 0.2s ease, transform 0.2s ease, color 0.2s ease;
}

#${containerId} .chat2note-option-button:hover,
#${containerId} .chat2note-option-button:focus-visible {
  background: var(--interactive-hover);
  transform: translateX(-2px);
  color: var(--text-primary);
}

#${containerId} .chat2note-option-button:active {
  transform: translateX(0);
}

#${containerId} .chat2note-option-icon {
  font-size: 1.1rem;
  line-height: 1;
}

#${containerId} .chat2note-option-label {
  font-size: 0.95rem;
}

#${containerId} .chat2note-scope-group {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px;
  padding: 4px 4px 0;
}

#${containerId} .chat2note-scope-button {
  border-radius: 999px;
  border: 1px solid rgba(96, 165, 250, 0.35);
  background: rgba(59, 130, 246, 0.12);
  color: #bfdbfe;
  font-size: 0.78rem;
  padding: 6px 10px;
  transition: background 0.2s ease, color 0.2s ease, border-color 0.2s ease;
}

#${containerId} .chat2note-scope-button:hover,
#${containerId} .chat2note-scope-button:focus-visible {
  background: rgba(59, 130, 246, 0.24);
  border-color: rgba(96, 165, 250, 0.65);
}

#${containerId} .chat2note-scope-button-active {
  background: linear-gradient(135deg, rgba(14, 165, 233, 0.55), rgba(16, 185, 129, 0.55));
  border-color: rgba(16, 185, 129, 0.9);
  color: #ecfeff;
}

#${containerId} .chat2note-sr-only {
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

/* Preview card styles */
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
  #${containerId} .chat2note-main-button,
  #${containerId} .chat2note-options-panel,
  #${containerId} .chat2note-option-button {
    transition: none;
  }
}
  `
}
