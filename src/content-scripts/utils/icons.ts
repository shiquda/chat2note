/**
 * Create SVG icon element for export targets
 * @param type - The target type
 * @returns SVG element
 */
type ExportIconType = 'local' | 'notion' | 'clipboard' | 'obsidian' | 'siyuan'

interface PathDefinition {
  d: string
  attrs?: Record<string, string>
}

export function createIcon(type: ExportIconType): SVGSVGElement {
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
  const paths: Record<ExportIconType, PathDefinition[]> = {
    local: [
      {
        d: 'M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.93a2 2 0 0 1-1.66-.9l-.82-1.2A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13c0 1.1.9 2 2 2Z',
      },
    ],
    notion: [
      {
        d: 'M11 17.5v-6.5h.5l4 6h.5v-6.5',
      },
      {
        d: 'M19.077 20.071l-11.53.887a1 1 0 0 1-.876-.397l-2.471-3.294a1 1 0 0 1-.2-.6V5.926a1 1 0 0 1 .923-.997l11.389-.876a2 2 0 0 1 1.262.33l1.535 1.023a2 2 0 0 1 .891 1.664V19.074a1 1 0 0 1-.923.997Z',
      },
      {
        d: 'M4.5 5.5l2.5 2.5',
      },
      {
        d: 'M20 7l-13 1v12.5',
      },
    ],
    clipboard: [
      {
        d: 'M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2v10c0 1.1-.9 2-2 2Zm14-12H8v12h10V4Z',
      },
    ],
    obsidian: [{ d: 'M12 2l6 5l-2 12l-4 3l-4 -3l-2 -12z' }, { d: 'M12 2v18' }, { d: 'M6 7l12 0' }],
    siyuan: [
      {
        d: 'M3 19a9 9 0 0 1 9 0 9 9 0 0 1 9 0',
      },
      {
        d: 'M3 6a9 9 0 0 1 9 0 9 9 0 0 1 9 0',
      },
      {
        d: 'M3 6v13',
      },
      {
        d: 'M12 6v13',
      },
      {
        d: 'M21 6v13',
      },
    ],
  }

  paths[type].forEach(pathDefinition => {
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
    path.setAttribute('d', pathDefinition.d)
    if (pathDefinition.attrs) {
      Object.entries(pathDefinition.attrs).forEach(([key, value]) => {
        path.setAttribute(key, value)
      })
    }
    svg.appendChild(path)
  })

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
