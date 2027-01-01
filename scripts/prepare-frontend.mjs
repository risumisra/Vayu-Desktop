import { execSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = process.cwd();
const upstreamDir = resolve(root, '.upstream/telegram-tt');
const distDir = resolve(root, 'dist');
const vayuDist = resolve(root, 'dist/vayu');

function run(cmd, cwd = root, env = process.env) {
  console.log(`[prepare] $ ${cmd} (cwd=${cwd})`);
  execSync(cmd, { cwd, stdio: 'inherit', env });
}

mkdirSync(resolve(root, '.upstream'), { recursive: true });

if (!existsSync(resolve(upstreamDir, 'package.json'))) {
  if (existsSync(resolve(upstreamDir, 'node_modules'))) {
    const tmpClone = resolve(root, '.upstream/telegram-tt-tmp');
    rmSync(tmpClone, { recursive: true, force: true });
    run('git clone --depth 1 https://github.com/Ajaxy/telegram-tt.git .upstream/telegram-tt-tmp');
    const savedNm = resolve(root, '.upstream/saved-nm');
    rmSync(savedNm, { recursive: true, force: true });
    renameSync(resolve(upstreamDir, 'node_modules'), savedNm);
    rmSync(upstreamDir, { recursive: true, force: true });
    renameSync(tmpClone, upstreamDir);
    renameSync(savedNm, resolve(upstreamDir, 'node_modules'));
  } else {
    run('git clone --depth 1 https://github.com/Ajaxy/telegram-tt.git .upstream/telegram-tt');
  }
}

run('npm run build:vayu');

run('node scripts/patch-upstream.mjs');

const telegramApiId = process.env.TELEGRAM_API_ID || '';
const telegramApiHash = process.env.TELEGRAM_API_HASH || '';
if (!telegramApiId || !telegramApiHash) {
  console.warn('[prepare] WARNING: TELEGRAM_API_ID or TELEGRAM_API_HASH is empty. Building unconfigured shell; set GitHub Secrets for live MTProto sign-in.');
}

if (!existsSync(resolve(upstreamDir, 'node_modules'))) {
  run('npm ci --legacy-peer-deps', upstreamDir);
}

const envContent = [
  'APP_ENV=production',
  'APP_TITLE=Vayu',
  'APP_NAME=Vayu',
  `TELEGRAM_API_ID=${telegramApiId}`,
  `TELEGRAM_API_HASH=${telegramApiHash}`,
  'BASE_URL=https://vayu.barbarik.dev/',
].join('\n');
writeFileSync(resolve(upstreamDir, '.env.production'), envContent, 'utf8');

run('npm run build:production', upstreamDir, {
  ...process.env,
  APP_ENV: 'production',
  APP_TITLE: 'Vayu',
  APP_NAME: 'Vayu',
  TELEGRAM_API_ID: telegramApiId,
  TELEGRAM_API_HASH: telegramApiHash,
  BASE_URL: 'https://vayu.barbarik.dev/',
  VAYU_ALLOW_EMPTY_CREDS: !telegramApiId || !telegramApiHash ? '1' : '0',
});

const upstreamDist = resolve(upstreamDir, 'dist');
if (!existsSync(upstreamDist)) {
  throw new Error('Upstream dist directory was not produced');
}

const tempVayu = resolve(root, '.upstream/vayu-bundle');
rmSync(tempVayu, { recursive: true, force: true });
cpSync(vayuDist, tempVayu, { recursive: true });

rmSync(distDir, { recursive: true, force: true });
cpSync(upstreamDist, distDir, { recursive: true });
cpSync(tempVayu, resolve(distDir, 'vayu'), { recursive: true });

const builtIndexPath = resolve(distDir, 'index.html');
let builtIndex = readFileSync(builtIndexPath, 'utf8');
if (!builtIndex.includes('./vayu/vayu.css')) {
  builtIndex = builtIndex.replace(
    '</head>',
    '  <link rel="stylesheet" href="./vayu/vayu.css">\n</head>',
  );
}
if (!builtIndex.includes('./vayu/vayu.js')) {
  builtIndex = builtIndex.replace(
    '</body>',
    '  <script type="module" src="./vayu/vayu.js"></script>\n</body>',
  );
}
writeFileSync(builtIndexPath, builtIndex, 'utf8');

console.log('[prepare] combined Telegram Web A + Vayu frontend bundle ready in dist/');
