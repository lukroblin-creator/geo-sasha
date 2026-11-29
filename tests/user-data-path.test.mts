import assert from 'node:assert/strict'
import { join } from 'node:path'
import test from 'node:test'

import { getStableUserDataPath, USER_DATA_DIRECTORY_NAME } from '../src/main/userDataPath.ts'

test('the profile storage folder stays independent from the app display name', (): void => {
  const appDataPath = join('users', 'lucas', 'Library', 'Application Support')
  assert.equal(USER_DATA_DIRECTORY_NAME, 'world-atlas')
  assert.equal(getStableUserDataPath(appDataPath), join(appDataPath, 'world-atlas'))
})
