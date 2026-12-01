const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const { findSystemPython, getVenvPython } = require('./python-helper.cjs');

const rootDir = path.resolve(__dirname, '..');
const backendDir = path.join(rootDir, 'backend');
const frontendDir = path.join(rootDir, 'frontend');
const venvDir = path.join(backendDir, '.venv');
const venvPython = getVenvPython(rootDir);

console.log('=== [1/3] Configurando entorno virtual Python en backend/.venv ===');
if (!fs.existsSync(venvPython)) {
  const sysPy = findSystemPython();
  console.log('Usando Python base:', sysPy);
  execFileSync(sysPy, ['-m', 'venv', venvDir], { stdio: 'inherit' });
}

console.log('=== [2/3] Instalando dependencias del motor Python y fuentes ===');
execFileSync(
  venvPython,
  ['-m', 'pip', 'install', '--upgrade', 'pip'],
  { stdio: 'inherit' }
);
execFileSync(
  venvPython,
  ['-m', 'pip', 'install', '-r', path.join(backendDir, 'requirements.txt')],
  { stdio: 'inherit' }
);
execFileSync(
  venvPython,
  [path.join(backendDir, 'scripts', 'setup_fonts.py')],
  { stdio: 'inherit' }
);

console.log('=== [3/3] Instalando dependencias del frontend (Electron + React) ===');
const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm';
execFileSync(npmCmd, ['install'], { cwd: frontendDir, stdio: 'inherit', shell: true });

console.log('\nConfiguración completada. Ejecuta "npm run dev" para iniciar o "npm run dist" para crear el instalador.');
