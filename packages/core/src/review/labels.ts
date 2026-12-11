import type { Label } from '../types'

export const isKeyMoment = (l: Label): boolean => l === 'Mistake' || l === 'Miss' || l === 'Blunder'
const isHighlight = (l: Label): boolean => l === 'Brilliant' || l === 'Great'
export const isNotable = (l: Label): boolean => isHighlight(l) || isKeyMoment(l) || l === 'Inaccuracy'
