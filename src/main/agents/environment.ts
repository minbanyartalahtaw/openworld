import { delimiter, join } from 'node:path'
import { markName } from './processes'
import type { Box } from './terminal'

export const secretName = /TOKEN|SECRET|PASSWORD|PASSWD|PASSPHRASE|API_?KEY|PRIVATE_?KEY|ACCESS_?KEY|CREDENTIAL|_AUTH$|COOKIE/i

export function cleaned(from: NodeJS.ProcessEnv, box: Box, keep?: RegExp): Record<string, string | undefined> {
  const env = Object.fromEntries(Object.entries(from).filter(([name]) => !secretName.test(name) || keep?.test(name)))
  const mounted = env['APPDIR']
  for (const name of ['APPDIR', 'APPIMAGE', 'ARGV0', 'OWD', 'ELECTRON_RUN_AS_NODE', 'NODE_OPTIONS', 'BASH_ENV', 'ENV']) delete env[name]
  if (mounted) for (const name of ['LD_LIBRARY_PATH', 'XDG_DATA_DIRS', 'GSETTINGS_SCHEMA_DIR']) env[name] = env[name]?.split(':').filter((part) => part && !part.startsWith(mounted)).join(':') || undefined
  env['PATH'] = box.path.split(delimiter).filter((part) => !mounted || !part.startsWith(mounted)).join(delimiter)
  env[markName] = box.mark
  if (box.mode === 'own') {
    for (const name of ['SSH_AUTH_SOCK', 'DBUS_SESSION_BUS_ADDRESS', 'GPG_AGENT_INFO', 'XAUTHORITY']) delete env[name]
    Object.assign(env, { TMPDIR: box.temp, XDG_CACHE_HOME: join(box.temp, 'cache'), npm_config_cache: join(box.temp, 'npm') })
  }
  return env
}
