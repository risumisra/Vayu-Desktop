import { copyFileSync, cpSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = process.cwd();
const target = resolve(process.env.TDESKTOP_DIR || join(root, '.upstream/tdesktop'));
const iconsDir = resolve(root, 'assets/icons');

function patchFile(relPath, fn) {
  const full = join(target, relPath);
  if (!existsSync(full)) {
    console.log(`[patch] skip missing ${relPath}`);
    return;
  }
  const before = readFileSync(full, 'utf8');
  const after = fn(before);
  if (after !== before) {
    writeFileSync(full, after, 'utf8');
    console.log(`[patch] updated ${relPath}`);
  }
}

function replaceAllBrandStrings(src) {
  return src
    .replaceAll('AyuGram Desktop', 'Vayu')
    .replaceAll('AyuGram Preferences', 'Vayu Preferences')
    .replaceAll('AyuGram for Windows', 'Vayu for Windows')
    .replaceAll('AyuGram', 'Vayu')
    .replaceAll('@ayugramchat', '@vayugramofficial')
    .replaceAll('@ayugram', '@vayugramofficial')
    .replaceAll('https://docs.ayugram.one', 'https://vayu.barbarik.dev')
    .replaceAll('docs.ayugram.one', 'vayu.barbarik.dev')
    .replaceAll('https://translate.ayugram.one', 'https://github.com/risumisra/Vayu-Desktop')
    .replaceAll('https://github.com/AyuGram', 'https://github.com/risumisra/Vayu-Desktop')
    .replaceAll('Radolyn Labs', 'Vayu')
    .replaceAll('u"ayugramchat"_q', 'u"vayugramofficial"_q')
    .replaceAll('u"ayugram"_q', 'u"vayugramofficial"_q')
    .replaceAll('exteraGram', 'Vayu')
    .replaceAll('\u2014', '-');
}

function walkFiles(dir, exts) {
  if (!existsSync(dir)) return [];
  const out = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) {
      out.push(...walkFiles(full, exts));
    } else if (exts.some((ext) => entry.endsWith(ext))) {
      out.push(full);
    }
  }
  return out;
}

patchFile('Telegram/SourceFiles/core/version.h', (src) =>
  src
    .replace(/AppId = "[^"]+"_cs;/, 'AppId = "{9F4C2E7B-1A83-4D6E-B502-7C8E3A1F0348}"_cs;')
    .replace(/AppNameOld = "[^"]+"_cs;/, 'AppNameOld = "Vayu for Windows"_cs;')
    .replace(/AppName = "[^"]+"_cs;/, 'AppName = "Vayu"_cs;')
    .replace(/AppFile = "[^"]+"_cs;/, 'AppFile = "Vayu"_cs;')
    .replace(/AppVersion = \d+;/, 'AppVersion = 3002048;')
    .replace(/AppVersionStr = "[^"]+";/, 'AppVersionStr = "03.02.48";'),
);

patchFile('Telegram/build/setup.iss', (src) =>
  src
    .replace('#define MyAppShortName "AyuGram"', '#define MyAppShortName "Vayu"')
    .replace('#define MyAppName "AyuGram Desktop"', '#define MyAppName "Vayu"')
    .replace('#define MyAppPublisher "Radolyn Labs"', '#define MyAppPublisher "Vayu"')
    .replace('#define MyAppURL "https://github.com/AyuGram"', '#define MyAppURL "https://vayu.barbarik.dev"')
    .replace('#define MyAppExeName "AyuGram.exe"', '#define MyAppExeName "Vayu.exe"')
    .replace('#define MyAppId "53F49750-6209-4FBF-9CA8-7A333C87D666"', '#define MyAppId "9F4C2E7B-1A83-4D6E-B502-7C8E3A1F0348"')
    .replaceAll('ayusetup-x64.', 'VAYU-win-x64.')
    .replaceAll('ayusetup.', 'VAYU-win.'),
);

patchFile('Telegram/SourceFiles/ayu/ui/settings/settings_main.cpp', (src) =>
  replaceAllBrandStrings(src)
    .replace(
      'u"AyuGram Desktop v"_q\n\t\t\t\t\t\t+ QString::fromLatin1(AppVersionStr)',
      'u"Vayu 03.02.48"_q',
    )
    .replace(
      'u"Vayu v"_q\n\t\t\t\t\t\t+ QString::fromLatin1(AppVersionStr)',
      'u"Vayu 03.02.48"_q',
    )
    .replace('u"Crowdin"_q', 'u"GitHub"_q'),
);

for (const file of walkFiles(join(target, 'Telegram/SourceFiles/ayu/ui/settings'), ['.cpp', '.h'])) {
  const before = readFileSync(file, 'utf8');
  const after = replaceAllBrandStrings(before);
  if (after !== before) {
    writeFileSync(file, after, 'utf8');
  }
}

patchFile('Telegram/SourceFiles/ayu/ui/ayu_logo.cpp', (src) =>
  src.replace('tdata/AyuGram-', 'tdata/Vayu-'),
);

function replaceBrandInStringsFile(src) {
  return src
    .split(/\r?\n/)
    .map((line) => {
      const m = /^(\s*"[^"]+"\s*=\s*")(.*)(";\s*)$/.exec(line);
      if (!m) {
        return line;
      }
      return `${m[1]}${replaceAllBrandStrings(m[2])}${m[3]}`;
    })
    .join('\n');
}

for (const file of walkFiles(join(target, 'Telegram/Resources/langs'), ['.strings'])) {
  const before = readFileSync(file, 'utf8');
  const after = replaceBrandInStringsFile(before);
  if (after !== before) {
    writeFileSync(file, after, 'utf8');
  }
}

const icon256 = join(iconsDir, 'icon-256.png');
const icon128 = join(iconsDir, 'icon-128.png');
const icon64 = join(iconsDir, 'icon-64.png');
const icon32 = join(iconsDir, 'icon-32.png');
const iconIco = join(iconsDir, 'icon.ico');
const iconSvg = join(iconsDir, 'app.svg');

const artDir = join(target, 'Telegram/Resources/art');
if (existsSync(artDir) && existsSync(iconIco)) {
  for (const name of ['icon256.ico', 'icon128.ico', 'icon64.ico', 'icon.ico']) {
    const p = join(artDir, name);
    if (existsSync(p)) copyFileSync(iconIco, p);
  }
  for (const [name, src] of [
    ['icon256.png', icon256],
    ['icon128.png', icon128],
    ['icon64.png', icon64],
    ['icon32.png', icon32],
    ['icon_round512.png', icon256],
    ['icon_round256.png', icon256],
    ['icon_round128.png', icon128],
  ]) {
    const p = join(artDir, name);
    if (existsSync(p)) copyFileSync(src, p);
  }
  const ayuArt = join(artDir, 'ayu');
  if (existsSync(ayuArt)) {
    for (const sub of readdirSync(ayuArt)) {
      const subPath = join(ayuArt, sub);
      if (!statSync(subPath).isDirectory()) continue;
      if (existsSync(join(subPath, 'app.png'))) copyFileSync(icon256, join(subPath, 'app.png'));
      if (existsSync(join(subPath, 'app.svg'))) copyFileSync(iconSvg, join(subPath, 'app.svg'));
      if (existsSync(join(subPath, 'app_icon.ico'))) copyFileSync(iconIco, join(subPath, 'app_icon.ico'));
    }
    console.log('[patch] replaced app icons across art/ayu/*');
  }
}

const vayuDest = join(target, 'Telegram/SourceFiles/vayu');
mkdirSync(vayuDest, { recursive: true });
cpSync(join(root, 'native/vayu'), vayuDest, { recursive: true });

const themeDstDir = join(target, 'Telegram/Resources/themes');
mkdirSync(themeDstDir, { recursive: true });
copyFileSync(join(root, 'native/vayu_theme.tdesktop-theme'), join(themeDstDir, 'vayu_pure_black.tdesktop-theme'));

const buildConfigHeader = `#pragma once
#define VAYU_STATS_ENDPOINT "${process.env.VAYU_STATS_ENDPOINT || ''}"
#define VAYU_STATS_TOKEN "${process.env.VAYU_STATS_TOKEN || ''}"
#define VAYU_CRASH_ENDPOINT "${process.env.VAYU_CRASH_ENDPOINT || ''}"
`;
writeFileSync(join(vayuDest, 'vayu_build_config.h'), buildConfigHeader, 'utf8');

patchFile('Telegram/CMakeLists.txt', (src) => {
  if (src.includes('vayu/vayu_telemetry.cpp')) {
    return src;
  }
  const block = `
set(vayu_files
    vayu/vayu_build_config.h
    vayu/vayu_meta.h
    vayu/vayu_custom_emoji.h
    vayu/vayu_custom_emoji.cpp
    vayu/vayu_telemetry.h
    vayu/vayu_telemetry.cpp
    vayu/vayu_crash.h
    vayu/vayu_crash.cpp
    vayu/vayu_updater.h
    vayu/vayu_updater.cpp
)
set(vayu_src_paths
    \${src_loc}/vayu/vayu_custom_emoji.cpp
    \${src_loc}/vayu/vayu_telemetry.cpp
    \${src_loc}/vayu/vayu_crash.cpp
    \${src_loc}/vayu/vayu_updater.cpp
)
set_source_files_properties(\${vayu_src_paths} PROPERTIES SKIP_PRECOMPILE_HEADERS ON)
`;
  let out = src.replace('set(ayugram_files', `${block}\nset(ayugram_files`);
  out = out.replace('${ayugram_files}', '${ayugram_files}\n    ${vayu_files}');
  out = out.replace(
    'target_include_directories(Telegram PRIVATE ${src_loc})',
    'target_include_directories(Telegram PRIVATE ${src_loc})\nif (WIN32)\n    target_link_libraries(Telegram PRIVATE dnsapi)\nendif()',
  );
  return out;
});

patchFile('Telegram/SourceFiles/ayu/ayu_infra.cpp', (src) => {
  if (src.includes('vayu/vayu_telemetry.h')) {
    return src;
  }
  let out = src.replace(
    '#include "ayu/ayu_infra.h"',
    '#include "ayu/ayu_infra.h"\n#include "vayu/vayu_telemetry.h"',
  );
  out = out.replace(
    'AyuLanguage::currentInstance()->fetchLanguage(id, baseId);',
    'Q_UNUSED(id); Q_UNUSED(baseId);',
  );
  out = out.replace(
    'InitTranslator();',
    'InitTranslator();\n\tVayu::SendAnonymousStartupPing(true, {});',
  );
  return out;
});

console.log(`[patch] completed native Vayu Desktop rebrand inside ${target}`);
