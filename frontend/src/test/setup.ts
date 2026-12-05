import 'fake-indexeddb/auto';
import { beforeEach } from 'vitest';
import { statesyncDb } from '../db/statesyncDb';

beforeEach(async () => {
  await statesyncDb.delete();
  await statesyncDb.open();
});
