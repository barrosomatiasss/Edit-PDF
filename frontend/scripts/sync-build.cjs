const fs = require('fs');
const path = require('path');

const frontendDir = path.resolve(__dirname, '..');
const resourcesDir = path.join(frontendDir, 'release', 'win-unpacked', 'resources');
const appDir = path.join(resourcesDir, 'app');

// 1. Eliminar app.asar antiguo si existe para que Electron use la carpeta resources/app actualizada
const oldAsar = path.join(resourcesDir, 'app.asar');
const oldAsarUnpacked = path.join(resourcesDir, 'app.asar.unpacked');
if (fs.existsSync(oldAsar)) {
  fs.rmSync(oldAsar, { force: true });
}
if (fs.existsSync(oldAsarUnpacked)) {
  fs.rmSync(oldAsarUnpacked, { recursive: true, force: true });
}

// 2. Recrear resources/app con dist/, dist-electron/ y package.json recién compilados
if (fs.existsSync(appDir)) {
  fs.rmSync(appDir, { recursive: true, force: true });
}
fs.mkdirSync(appDir, { recursive: true });

fs.cpSync(path.join(frontendDir, 'dist'), path.join(appDir, 'dist'), { recursive: true });
fs.cpSync(path.join(frontendDir, 'dist-electron'), path.join(appDir, 'dist-electron'), { recursive: true });
fs.cpSync(path.join(frontendDir, 'package.json'), path.join(appDir, 'package.json'));

console.log('Recursos de producción sincronizados en:', appDir);
