import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const upstreamDir = resolve(process.cwd(), '.upstream/telegram-tt');

function replaceIfPresent(relPath, replacer) {
  const fullPath = resolve(upstreamDir, relPath);
  if (!existsSync(fullPath)) {
    console.log(`[patch] skip missing ${relPath}`);
    return;
  }
  const before = readFileSync(fullPath, 'utf8');
  const after = replacer(before);
  if (after !== before) {
    writeFileSync(fullPath, after, 'utf8');
    console.log(`[patch] updated ${relPath}`);
  } else {
    console.log(`[patch] no change in ${relPath}`);
  }
}

replaceIfPresent('src/config.ts', (src) =>
  src.replace(/export const PAGE_TITLE_TAURI = ['"][^'"]+['"];/, "export const PAGE_TITLE_TAURI = 'Vayu';"),
);

replaceIfPresent('src/api/gramjs/methods/client.ts', (src) =>
  src.replaceAll('appVersion: `${APP_VERSION} ${APP_CODE_NAME}`,', "appVersion: '13.2.2',"),
);

replaceIfPresent('vite.config.ts', (src) => {
  let out = src;
  out = out.replace(
    "connect-src 'self' wss://*.web.telegram.org blob: http: https: wss:",
    "connect-src 'self' ipc: http://ipc.localhost https://ipc.localhost wss://*.web.telegram.org blob: http: https: wss:",
  );
  out = out.replace(
    /const defaultAppTitle = `Telegram\$\{[^`]+`;/,
    "const defaultAppTitle = 'Vayu';",
  );
  out = out.replace(
    "if (appEnv !== 'test' && (!telegramApiId || !telegramApiHash)) {",
    "if (appEnv !== 'test' && process.env.VAYU_ALLOW_EMPTY_CREDS !== '1' && (!telegramApiId || !telegramApiHash)) {",
  );
  return out;
});

replaceIfPresent('src/styles/index.scss', (src) => {
  if (src.includes('vayu-prepaint-black')) {
    return src;
  }
  return `${src}\nhtml.vayu-prepaint-black, html.vayu-prepaint-black body { background: #000000; color: #f5f5f7; }\n`;
});

replaceIfPresent('index.html', (src) => {
  let out = src;
  if (!out.includes('vayu-prepaint-black')) {
    out = out.replace(
      '<html lang="en"',
      '<html lang="en" data-vayu-theme="pure-black" class="notranslate initial vayu-prepaint-black theme-dark"',
    );
  }
  if (!out.includes('content="#000000"')) {
    out = out.replace(
      '<meta name="theme-color" content="#ffffff">',
      '<meta name="theme-color" content="#000000">',
    );
  }
  if (!out.includes('vayu-frame0-style')) {
    out = out.replace(
      '</head>',
      '  <style id="vayu-frame0-style">html,body,#root{background:#000000;color:#f5f5f7;}</style>\n  <link rel="stylesheet" href="./vayu/vayu.css">\n</head>',
    );
  }
  if (!out.includes('./vayu/vayu.js')) {
    out = out.replace(
      '</body>',
      '  <script type="module" src="./vayu/vayu.js"></script>\n</body>',
    );
  }
  return out;
});

replaceIfPresent('src/util/handleError.ts', (src) => {
  if (src.includes('__VAYU_REPORT_ERROR__')) {
    return src;
  }
  return `${src}\nwindow.addEventListener('unhandledrejection', (evt) => { const r = evt.reason; if (window.__TAURI_INTERNALS__?.invoke && localStorage.getItem('vayu_config_mirror')?.includes('"crashReportsEnabled":true')) { void window.__TAURI_INTERNALS__.invoke('report_renderer_error', { exceptionClass: 'UnhandledRejection', exceptionMessage: String(r?.message || r || 'rejection').slice(0, 500), stackTrace: String(r?.stack || r || '').slice(0, 16000) }); } });\n`;
});

replaceIfPresent('src/api/gramjs/methods/messages.ts', (src) => {
  if (src.includes('vayuNoWebpageHook')) {
    return src;
  }
  return src.replace(
    'export async function sendMessage(',
    'const vayuNoWebpageHook = (entities?: unknown[]) => Array.isArray(entities) && entities.some((e: any) => typeof e?.url === "string" && /^https:\\/\\/vayu\\.barbarik\\.dev\\/e\\/(\\d+)$/.test(e.url));\nexport async function sendMessage(',
  );
});

replaceIfPresent('src/api/gramjs/updates/mtpUpdateHandler.ts', (src) => {
  let out = src;
  if (!out.includes('vayuDeleteHook')) {
    out = out.replace(
      "update instanceof GramJs.UpdateDeleteChannelMessages",
      "update instanceof GramJs.UpdateDeleteChannelMessages",
    );
    out = out.replace(
      "sendApiUpdate({\n      '@type': 'deleteMessages',\n      ids: update.messages,\n    });",
      "const vayuDeleteHook = (globalThis as any).__VAYU_HOOKS__?.onMessagesDeleted; if (vayuDeleteHook) { try { vayuDeleteHook('', update.messages, []); } catch {} }\n    sendApiUpdate({\n      '@type': 'deleteMessages',\n      ids: update.messages,\n    });",
    );
  }
  return out;
});

console.log('[patch] completed upstream patch pass');
