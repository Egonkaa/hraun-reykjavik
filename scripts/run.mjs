// Runs a command with every temporary-file location pointed inside this
// project (.cache/tmp), so builds, the server and image generation never write
// to the system temp folder (on Windows, drive C:).
//
//   node scripts/run.mjs astro build
//   node scripts/run.mjs node --env-file-if-exists=.env ./dist/server/entry.mjs
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tmp = path.join(root, '.cache', 'tmp');
fs.mkdirSync(tmp, { recursive: true });

const [cmd, ...args] = process.argv.slice(2);
if (!cmd) {
  console.error('usage: node scripts/run.mjs <command> [args...]');
  process.exit(2);
}

const env = { ...process.env, TEMP: tmp, TMP: tmp, TMPDIR: tmp };
const isNode = cmd === 'node';
const child = spawn(isNode ? process.execPath : cmd, args, {
  cwd: root,
  env,
  stdio: 'inherit',
  // non-node commands (astro) are resolved from node_modules/.bin via the shell
  shell: !isNode,
});

const forward = (sig) => () => child.kill(sig);
process.on('SIGINT', forward('SIGINT'));
process.on('SIGTERM', forward('SIGTERM'));
child.on('exit', (code, signal) => process.exit(signal ? 1 : (code ?? 0)));
