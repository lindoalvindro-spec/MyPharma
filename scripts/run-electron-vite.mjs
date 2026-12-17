import { spawn } from 'node:child_process';
import path from 'node:path';

const args = process.argv.slice(2);
if (args.length === 0) {
  args.push('dev');
}

const env = { ...process.env };
delete env.ELECTRON_RUN_AS_NODE;

const cliPath = path.join(
  process.cwd(),
  'node_modules',
  'electron-vite',
  'bin',
  'electron-vite.js'
);

const child = spawn(process.execPath, [cliPath, ...args], {
  stdio: 'inherit',
  shell: false,
  env
});

child.on('exit', (code) => {
  process.exit(code ?? 0);
});
