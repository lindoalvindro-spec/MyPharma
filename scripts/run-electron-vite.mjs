import { spawn } from 'node:child_process';
import path from 'node:path';

const mode = process.argv[2] || 'dev';
const env = { ...process.env };
delete env.ELECTRON_RUN_AS_NODE;

const bin = path.join(
  process.cwd(),
  'node_modules',
  '.bin',
  process.platform === 'win32' ? 'electron-vite.cmd' : 'electron-vite'
);

const child = spawn(bin, [mode], {
  stdio: 'inherit',
  shell: process.platform === 'win32',
  env
});

child.on('exit', (code) => {
  process.exit(code ?? 0);
});
