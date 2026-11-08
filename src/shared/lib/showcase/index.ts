import raw from '@/showcase.yml'
import { parseShowcaseSites } from './parse-showcase'

export const showcaseSites = parseShowcaseSites(raw)

export type { ShowcaseSite, ShowcaseTone } from './parse-showcase'
