/**
 * Create SVG icon element for export targets
 * @param type - The target type
 * @returns SVG element
 */
export function createIcon(
  type: 'local' | 'notion' | 'clipboard' | 'obsidian' | 'siyuan'
): SVGSVGElement {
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

  // Define paths for different icon types
  const paths = {
    local:
      'M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.93a2 2 0 0 1-1.66-.9l-.82-1.2A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13c0 1.1.9 2 2 2Z',
    notion: 'M2 6h2M2 10h2M2 14h2M2 18h2M6 6h12a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6M6 10h12M6 14h8',
    clipboard:
      'M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2v10c0 1.1-.9 2-2 2Zm14-12H8v12h10V4Z',
    obsidian:
      'M5 4a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1V5a1 1 0 0 0-1-1Zm3.5 3.5a.5.5 0 1 1 1 0 .5.5 0 0 1-1 0Zm7 0a.5.5 0 1 1 1 0 .5.5 0 0 1-1 0Zm-7 9a.5.5 0 1 1 1 0 .5.5 0 0 1-1 0Zm7 0a.5.5 0 1 1 1 0 .5.5 0 0 1-1 0ZM12 10.5l2.5-2.5 2.5 2.5-2.5 2.5Z',
    siyuan:
      'M4 4h6a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Zm8 0h6a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2h-6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Zm-8 8h6a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-6a2 2 0 0 1 2-2Zm8 0h6a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2h-6a2 2 0 0 1-2-2v-6a2 2 0 0 1 2-2Z',
  }

  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
  path.setAttribute('d', paths[type])
  svg.appendChild(path)

  return svg
}

/**
 * Get the main export button icon SVG
 * @returns SVG string
 */
export function getMainButtonIcon(): string {
  return `
<svg class="chat2note-main-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="M12 3v12"></path>
  <path d="M8 11l4 4 4-4"></path>
  <path d="M5 17h14"></path>
</svg>`
}
