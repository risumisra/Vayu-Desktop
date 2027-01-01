import { createHash } from 'node:crypto';
import { execSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = process.cwd();
const outDir = resolve(root, 'release-out');
const targetDir = resolve(root, 'src-tauri/target/x86_64-pc-windows-msvc/release');
const fallbackTargetDir = resolve(root, 'src-tauri/target/release');
const activeTarget = existsSync(targetDir) ? targetDir : fallbackTargetDir;

const now = new Date();
const yyyy = now.getUTCFullYear();
const mm = String(now.getUTCMonth() + 1).padStart(2, '0');
const dd = String(now.getUTCDate()).padStart(2, '0');
const dateStamp = `${yyyy}${mm}${dd}`;

rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });

function sha256Of(filePath) {
  const hash = createHash('sha256');
  hash.update(readFileSync(filePath));
  return hash.digest('hex').toLowerCase();
}

const nsisDir = resolve(activeTarget, 'bundle/nsis');
if (!existsSync(nsisDir)) {
  throw new Error(`NSIS output directory not found: ${nsisDir}`);
}
const nsisExe = readdirSync(nsisDir).find((f) => f.toLowerCase().endsWith('.exe'));
if (!nsisExe) {
  throw new Error('NSIS installer .exe not found');
}

const installerName = `VAYU-win-x64-${dateStamp}.exe`;
const installerDst = resolve(outDir, installerName);
copyFileSync(resolve(nsisDir, nsisExe), installerDst);
const installerSha = sha256Of(installerDst);
writeFileSync(resolve(outDir, `${installerName}.sha256`), `${installerSha}  ${installerName}\n`, 'utf8');

const portableStage = resolve(outDir, 'portable-stage');
mkdirSync(portableStage, { recursive: true });
const exeName = existsSync(resolve(activeTarget, 'vayu-desktop.exe'))
  ? 'vayu-desktop.exe'
  : readdirSync(activeTarget).find((f) => f.toLowerCase().endsWith('.exe') && !f.toLowerCase().includes('setup'));
if (!exeName) {
  throw new Error('Compiled Windows executable not found');
}
copyFileSync(resolve(activeTarget, exeName), resolve(portableStage, 'Vayu.exe'));
copyFileSync(resolve(root, 'LICENSE'), resolve(portableStage, 'LICENSE'));
writeFileSync(
  resolve(portableStage, 'README.txt'),
  'Vayu Desktop 03.02.48 (Portable)\nRun Vayu.exe directly. Configuration and local history are stored in %APPDATA%\\Vayu.\n',
  'utf8',
);

const zipName = `VAYU-win-x64-${dateStamp}.zip`;
const zipDst = resolve(outDir, zipName);
execSync(
  `powershell -NoProfile -Command "Compress-Archive -Path '${portableStage}\\*' -DestinationPath '${zipDst}' -Force"`,
  { stdio: 'inherit' },
);
rmSync(portableStage, { recursive: true, force: true });
const zipSha = sha256Of(zipDst);
writeFileSync(resolve(outDir, `${zipName}.sha256`), `${zipSha}  ${zipName}\n`, 'utf8');

const installerSize = statSync(installerDst).size;
const zipSize = statSync(zipDst).size;

const hasApiCreds = Boolean(process.env.TELEGRAM_API_ID && process.env.TELEGRAM_API_HASH);
const notes = [
  '## Vayu Desktop 03.02.48',
  '',
  ...(hasApiCreds ? [] : ['> Build note: `TELEGRAM_API_ID` / `TELEGRAM_API_HASH` were not set in CI secrets during this build. Add them and re-run workflow to enable live Telegram MTProto sign-in.', '']),
  `- Installer: \`${installerName}\` (${installerSize} bytes)`,
  `- Portable: \`${zipName}\` (${zipSize} bytes)`,
  '',
  `**SHA-256:** \`${installerSha}\``,
  '',
  `- Portable SHA-256: \`${zipSha}\``,
  '- License: GNU GPL v3.0 or later',
  '- Website: https://vayu.barbarik.dev',
  '- Channel: https://t.me/vayugramofficial',
].join('\n');

writeFileSync(resolve(outDir, 'release-notes.md'), notes, 'utf8');

console.log(`[package] ${installerName} size=${installerSize} sha256=${installerSha}`);
console.log(`[package] ${zipName} size=${zipSize} sha256=${zipSha}`);
