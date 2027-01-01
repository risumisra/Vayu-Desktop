import { createHash } from 'node:crypto';
import { execSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = process.cwd();
const tdesktopDir = resolve(process.env.TDESKTOP_DIR || join(root, '.upstream/tdesktop'));
const releaseBinDir = resolve(process.env.RELEASE_BIN_DIR || join(tdesktopDir, 'out/Release'));
const outDir = resolve(root, 'release-out');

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

const candidates = ['Vayu.exe', 'AyuGram.exe', 'Telegram.exe'];
const foundExe = candidates.find((n) => existsSync(join(releaseBinDir, n)));
if (!foundExe) {
  throw new Error(`No compiled executable found in ${releaseBinDir}`);
}

const portableStage = join(outDir, 'portable-stage');
mkdirSync(portableStage, { recursive: true });
copyFileSync(join(releaseBinDir, foundExe), join(portableStage, 'Vayu.exe'));
for (const extra of readdirSync(releaseBinDir)) {
  if (extra.endsWith('.dll') || extra === 'modules') {
    const src = join(releaseBinDir, extra);
    const dst = join(portableStage, extra);
    if (statSync(src).isFile()) {
      copyFileSync(src, dst);
    }
  }
}
copyFileSync(join(root, 'LICENSE'), join(portableStage, 'LICENSE'));
writeFileSync(
  join(portableStage, 'README.txt'),
  'Vayu Desktop 03.02.48 (Native C++/Qt6 Portable)\nRun Vayu.exe directly.\n',
  'utf8',
);

const zipName = `VAYU-win-x64-${dateStamp}.zip`;
const zipPath = join(outDir, zipName);
execSync(
  `powershell -NoProfile -Command "Compress-Archive -Path '${portableStage}\\*' -DestinationPath '${zipPath}' -Force"`,
  { stdio: 'inherit' },
);
rmSync(portableStage, { recursive: true, force: true });
const zipSha = sha256Of(zipPath);
writeFileSync(join(outDir, `${zipName}.sha256`), `${zipSha}  ${zipName}\n`, 'utf8');

const installerName = `VAYU-win-x64-${dateStamp}.exe`;
const installerPath = join(outDir, installerName);
const issPath = join(tdesktopDir, 'Telegram/build/setup.iss');
let hasInstaller = false;
try {
  execSync('where iscc', { stdio: 'ignore' });
  if (existsSync(issPath)) {
    const stageSetup = join(outDir, 'setup-stage');
    mkdirSync(stageSetup, { recursive: true });
    copyFileSync(join(releaseBinDir, foundExe), join(stageSetup, 'Vayu.exe'));
    const customIss = join(outDir, 'vayu-setup.iss');
    writeFileSync(customIss, `
[Setup]
AppId={{9F4C2E7B-1A83-4D6E-B502-7C8E3A1F0348}
AppName=Vayu
AppVersion=03.02.48
AppPublisher=Vayu
AppPublisherURL=https://vayu.barbarik.dev
AppSupportURL=https://github.com/risumisra/Vayu-Desktop
AppUpdatesURL=https://github.com/risumisra/Vayu-Desktop/releases
DefaultDirName={localappdata}\\Vayu
DefaultGroupName=Vayu
OutputDir=${outDir}
OutputBaseFilename=VAYU-win-x64-${dateStamp}
SetupIconFile=${join(root, 'assets/icons/icon.ico')}
UninstallDisplayIcon={app}\\Vayu.exe
Compression=lzma2
SolidCompression=yes
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
WizardStyle=modern
CloseApplications=force

[Files]
Source: "${join(stageSetup, 'Vayu.exe')}"; DestDir: "{app}"; Flags: ignoreversion
Source: "${join(root, 'LICENSE')}"; DestDir: "{app}"; Flags: ignoreversion

[Icons]
Name: "{group}\\Vayu"; Filename: "{app}\\Vayu.exe"
Name: "{autodesktop}\\Vayu"; Filename: "{app}\\Vayu.exe"

[Run]
Filename: "{app}\\Vayu.exe"; Description: "Launch Vayu"; Flags: nowait postinstall skipifsilent
`, 'utf8');
    execSync(`iscc "${customIss}"`, { stdio: 'inherit' });
    rmSync(stageSetup, { recursive: true, force: true });
    rmSync(customIss, { force: true });
    hasInstaller = existsSync(installerPath);
  }
} catch {
  console.log('[package] Inno Setup not found, skipping .exe installer');
}

const lines = ['## Vayu Desktop 03.02.48 (Native C++/Qt6)', ''];
if (hasInstaller) {
  const installerSha = sha256Of(installerPath);
  writeFileSync(join(outDir, `${installerName}.sha256`), `${installerSha}  ${installerName}\n`, 'utf8');
  lines.push(`- Installer: \`${installerName}\` (${statSync(installerPath).size} bytes)`);
  lines.push(`- Portable: \`${zipName}\` (${statSync(zipPath).size} bytes)`);
  lines.push('', `**SHA-256:** \`${installerSha}\``, '');
  lines.push(`- Portable SHA-256: \`${zipSha}\``);
  console.log(`[package] ${installerName} size=${statSync(installerPath).size} sha256=${installerSha}`);
} else {
  lines.push(`- Portable: \`${zipName}\` (${statSync(zipPath).size} bytes)`);
  lines.push('', `**SHA-256:** \`${zipSha}\``);
}
lines.push('- License: GNU GPL v3.0 or later', '- Website: https://vayu.barbarik.dev', '- Channel: https://t.me/vayugramofficial');
writeFileSync(join(outDir, 'release-notes.md'), lines.join('\n'), 'utf8');
console.log(`[package] ${zipName} size=${statSync(zipPath).size} sha256=${zipSha}`);
