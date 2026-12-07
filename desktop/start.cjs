const { spawn } = require('node:child_process');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const ui = 'http://localhost:8081/';
let metro;

async function available() {
  try {
    const response = await fetch(ui, { signal: AbortSignal.timeout(1500) });
    return response.ok && (await response.text()).includes('Смотрим вместе');
  } catch { return false; }
}

async function start() {
  if (!(await available())) {
    metro = spawn(process.execPath, ['node_modules/expo/bin/cli', 'start', '--port', '8081', '--offline'], { cwd: root, stdio: 'inherit', windowsHide: true });
    const deadline = Date.now() + 60000;
    while (!(await available())) {
      if (metro.exitCode !== null || Date.now() > deadline) throw new Error('Не удалось запустить интерфейс кинотеатра. Проверьте порт 8081.');
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
  }
  const env = { ...process.env };
  delete env.ELECTRON_RUN_AS_NODE;
  const desktop = spawn(require('electron'), [path.join(__dirname, 'main.cjs'), '--ui=' + ui], { cwd: root, stdio: 'inherit', env });
  desktop.on('error', (error) => { console.error(error); metro?.kill(); process.exitCode = 1; });
  desktop.on('exit', (code) => { metro?.kill(); process.exitCode = code || 0; });
}
start().catch((error) => { console.error(error); metro?.kill(); process.exitCode = 1; });
