import {
  DemoSitePage,
  demoSiteIds,
  generateDemoMetadata,
} from '@/_pages/showcase'

export function generateStaticParams() {
  return demoSiteIds.map((slug) => ({ slug }))
}

export { generateDemoMetadata as generateMetadata }

export default DemoSitePage
