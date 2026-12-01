const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

function findSystemPython() {
  const localAppData = process.env.LOCALAPPDATA || '';
  const candidates = [
    path.join(localAppData, 'Python', 'bin', 'python.exe'),
    path.join(localAppData, 'Programs', 'Python', 'Python312', 'python.exe'),
    path.join(localAppData, 'Programs', 'Python', 'Python311', 'python.exe'),
    path.join(localAppData, 'Programs', 'Python', 'Python313', 'python.exe'),
    path.join(localAppData, 'Programs', 'Python', 'Python314', 'python.exe'),
    'python',
    'py',
  ];

  for (const bin of candidates) {
    try {
      if (bin.includes(path.sep) && !fs.existsSync(bin)) {
        continue;
      }
      const out = execFileSync(bin, ['--version'], {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
      });
      if (out && out.includes('Python 3.')) {
        return bin;
      }
    } catch {
      // Probar siguiente candidato
    }
  }

  throw new Error(
    'No se encontró Python 3 instalado en el sistema. Instala Python 3.11+ desde https://www.python.org/'
  );
}

function getVenvPython(rootDir) {
  return process.platform === 'win32'
    ? path.join(rootDir, 'backend', '.venv', 'Scripts', 'python.exe')
    : path.join(rootDir, 'backend', '.venv', 'bin', 'python');
}

module.exports = { findSystemPython, getVenvPython };
