const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const { getVenvPython } = require('./python-helper.cjs');

const rootDir = path.resolve(__dirname, '..');
const venvPython = getVenvPython(rootDir);

if (!fs.existsSync(venvPython)) {
  console.error('No se encontró backend/.venv. Ejecutando configuración inicial...');
  require('./setup.cjs');
}

execFileSync(
  venvPython,
  [path.join(rootDir, 'backend', 'scripts', 'setup_fonts.py')],
  { stdio: 'inherit' }
);

execFileSync(
  venvPython,
  [path.join(rootDir, 'backend', 'scripts', 'build_engine.py')],
  { stdio: 'inherit' }
);
