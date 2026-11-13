import raw from '@/showcase.yml'
import { parseShowcaseSites } from './parse-showcase'

export const showcaseSites = parseShowcaseSites(raw)

export type { ShowcaseCopy, ShowcaseSite, ShowcaseTone } from './parse-showcase'
export { showcaseCopy } from './parse-showcase'
