const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const rootDir = path.resolve(__dirname, '..');
const cscPath = 'C:\\Windows\\Microsoft.NET\\Framework64\\v4.0.30319\\csc.exe';
const iconPath = path.join(rootDir, 'frontend', 'public', 'icon.ico');
const launcherCs = path.join(rootDir, 'scripts', 'Launcher.cs');
const outExe = path.join(rootDir, 'Edit-PDF.exe');

if (process.platform === 'win32' && fs.existsSync(cscPath)) {
  try {
    execFileSync(
      cscPath,
      [
        '/nologo',
        '/target:winexe',
        `/win32icon:${iconPath}`,
        `/out:${outExe}`,
        launcherCs,
      ],
      { stdio: 'inherit' }
    );
    console.log('Lanzador local actualizado:', outExe);
  } catch (err) {
    console.warn('Aviso: No se pudo actualizar Edit-PDF.exe (puede estar abierto en este momento).');
  }
}
