import fs from 'node:fs/promises';
import path from 'node:path';

export async function withWorkspace(root, action) {
  await fs.mkdir(root, { recursive: true, mode: 0o700 });
  const canonicalRoot = await fs.realpath(root);
  if (/[,"]/u.test(canonicalRoot)) {
    throw new Error('Judge workspace path must not contain commas or double quotes (Docker mount syntax)');
  }
  const directory = await fs.mkdtemp(path.join(canonicalRoot, 'submission-'));
  try {
    return await action(directory);
  } finally {
    await fs.rm(directory, { recursive: true, force: true });
  }
}
