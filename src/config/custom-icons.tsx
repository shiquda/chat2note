/**
 * Custom icon components
 * These icons are custom-designed for Chat2Note and not available in standard icon libraries
 */

export interface IconProps extends React.SVGProps<SVGSVGElement> {
  size?: number | string
  color?: string
  stroke?: string
}

/**
 * Custom Obsidian icon
 * Based on design in tmp/obsidian.svg
 */
export function IconObsidian({
  size = 24,
  color = 'currentColor',
  stroke = '2',
  ...props
}: IconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      className="icon icon-tabler icon-tabler-obsidian"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      strokeWidth={stroke}
      stroke={color}
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <path stroke="none" d="M0 0h24v24H0z" fill="none" />
      <path d="M12 2l6 5l-2 12l-4 3l-4 -3l-2 -12z" />
      <path d="M12 2v18" />
      <path d="M6 7l12 0" />
    </svg>
  )
}

/**
 * Custom Joplin icon styled to match Tabler icons
 */
export function IconJoplin({
  size = 24,
  color = 'currentColor',
  stroke = '2',
  ...props
}: IconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      className="icon icon-tabler icon-tabler-brand-joplin"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      strokeWidth={stroke}
      stroke={color}
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <path stroke="none" d="M0 0h24v24H0z" fill="none" />
      <path d="M7 4h7l5 5v9a2 2 0 0 1-2 2h-10a3 3 0 0 0 3 -3v-11" />
      <path d="M14 4v4h4" />
      <path d="M14 8v5a3 3 0 0 1-3 3h-2a2 2 0 0 1-2 -2" />
      <path d="M10 8h4" />
    </svg>
  )
}
