/** The supported npm baseline and matching official source tag. */
export const DSH_BASELINE = '0.2.3-alpha.3'
export const DSH_MIN_SUPPORTED_VERSION = '0.2.2-rc.1'
export const DSH_SOURCE_VERSION = '0.2.3-alpha.3'
export const DSH_SOURCE_COMMITS = Object.freeze({
  '0.2.3-alpha.3': '841f76d3c51966375ebed9b25512ebce4ac02079',
  '0.2.3-alpha.2': '4b399c39a6d1479cd84ca591b4d7c88e24d38a96',
  '0.2.2-rc.5': '9c2670d3bce5275e0d1610272958121af87787bb',
  '0.2.2-rc.4': '3f321d32bfe382212a8ed8785c1d47a5a300aa23',
  '0.2.2-rc.3': '38a6a5c965aa99ab525161efb7cc5cf1fe62fced',
  '0.2.2-rc.1': '66491b05e3f05ad35bcdd4f6cd7ed26041d9e3db',
  '0.2.2-rc.2': 'ddac96760b6edf8fa0fe17cbdcf0b512f4c12b2c',
})
export const DSH_PEER_RANGE = '^0.2.2-rc.1 || 0.2.3-alpha.2 || 0.2.3-alpha.3'
export const DSH_EXPERIMENTAL_PEER_RANGE = '0.2.2-rc.1 || 0.2.2-rc.2 || 0.2.2-rc.3 || 0.2.2-rc.4 || 0.2.2-rc.5 || 0.2.3-alpha.2 || 0.2.3-alpha.3'
export const DSH_VERIFY_VERSION = process.env.DSH_VERIFY_VERSION ?? DSH_BASELINE
if (!Object.hasOwn(DSH_SOURCE_COMMITS, DSH_VERIFY_VERSION)) {
  throw new Error('Unsupported DSH verification version')
}

/** Read version identities from either registry or packed-source pnpm resolutions. */
export function resolvedDshPackages(lockfile) {
  const packages = lockfile.split('\npackages:\n', 2)[1]?.split('\nsnapshots:\n', 1)[0] ?? ''
  return [...packages.matchAll(/^ {2}['"](@deepseek-ai\/dsh-[^@'"]+)@([^'"]+)['"]:\n((?: {4}[^\n]*\n|\n)*)/gmu)]
    .map(([, name, reference, metadata]) => ({
      name,
      version: reference.startsWith('file:')
        ? /^ {4}version: (\S+)$/mu.exec(metadata)?.[1] ?? reference
        : reference,
    }))
}
