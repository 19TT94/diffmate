import styled from 'styled-components'

// Utils
import { contrastRatio } from '../lib/color'

// Marks a hunk or file row that has a question still waiting on the agent.
export function QuestionMarker() {
  return <Marker title="Waiting on an answer from the agent">?</Marker>
}

// The marker's background is its text color at this opacity.
const TINT = 0.16

// `top` laid over `bottom` at the given opacity; both #rrggbb.
function mix(top: string, bottom: string, alpha: number): string {
  const channel = (hex: string, i: number) =>
    Number.parseInt(hex.slice(1 + 2 * i, 3 + 2 * i), 16)
  const mixed = [0, 1, 2].map((i) =>
    Math.round(channel(top, i) * alpha + channel(bottom, i) * (1 - alpha))
      .toString(16)
      .padStart(2, '0'),
  )
  return `#${mixed.join('')}`
}

// Style Overrides
const Marker = styled.span`
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 1.25rem;
  height: 1.25rem;
  border-radius: ${({ theme }) => theme.radii.full};
  font-family: ${({ theme }) => theme.fonts.body};
  font-size: ${({ theme }) => theme.fontSizes.xs};
  font-weight: ${({ theme }) => theme.fontWeights.semibold};
  // agentOnWhite is for light surfaces; on a dark one use the agent color, or
  // the page's text color if that is too dim to read.
  color: ${({ theme: { scheme, colors } }) => {
    if (scheme !== 'dark') return colors.agentOnWhite
    // The lightest dark surface it sits on, under its own tint.
    const behind = mix(colors.agent, colors.tertiary, TINT)
    return contrastRatio(colors.agent, behind) >= 4.5
      ? colors.agent
      : colors.secondary
  }};
  background: color-mix(in srgb, currentColor ${TINT * 100}%, transparent);
`
