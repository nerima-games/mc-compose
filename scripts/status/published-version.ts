/**
 * published-version.ts — reads the version the public URL serves now, which a
 * `live/*` result has to match (`dod-rules.ts`). `deploy.yaml` of mc-host-web
 * writes it to `version.json` at the root of the Pages site.
 *
 * Anything but a `version` of the `status/v1` shape yields no version, so every
 * `live/*` result stays stale. The module never touches the network: `build.ts`
 * passes the real `get`.
 */
import { ORGANIZATION } from './registry'
import { VERSION_PATTERN } from './schema'

export const PUBLISHED_VERSION_URL: string = `https://${ORGANIZATION}.github.io/mc-host-web/version.json`

export type PublishedVersion =
  | { readonly version: string }
  | { readonly version: undefined; readonly reason: string }

export const fetchPublishedVersionFrom = async (get: (url: string) => Promise<Response>): Promise<PublishedVersion> => {
  const unavailable = (reason: string): PublishedVersion => ({ version: undefined, reason: `${PUBLISHED_VERSION_URL}: ${reason}` })
  try {
    const response = await get(PUBLISHED_VERSION_URL)
    if (!response.ok) return unavailable(`HTTP ${response.status}`)
    const body: unknown = await response.json()
    if (typeof body !== 'object' || body === null || !('version' in body)) return unavailable('no version field')
    const { version } = body
    if (typeof version !== 'string' || !VERSION_PATTERN.test(version)) return unavailable('version is not a version string')
    return { version }
  } catch (error) {
    return unavailable(error instanceof Error ? error.message : String(error))
  }
}
