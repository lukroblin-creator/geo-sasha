import { join } from 'node:path'

/** Stable folder name for local profiles; do not derive it from the display name. */
export const USER_DATA_DIRECTORY_NAME = 'world-atlas'

export function getStableUserDataPath(appDataPath: string): string {
  return join(appDataPath, USER_DATA_DIRECTORY_NAME)
}
