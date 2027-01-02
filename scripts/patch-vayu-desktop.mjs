import { execSync } from 'node:child_process';
import { copyFileSync, cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = process.cwd();
const target = resolve(process.env.TDESKTOP_DIR || join(root, '.upstream/tdesktop'));
const iconsDir = resolve(root, 'assets/icons');

function patchFile(relPath, fn) {
  const full = join(target, relPath);
  if (!existsSync(full)) {
    console.log(`[vayu-patch] skip missing ${relPath}`);
    return;
  }
  const before = readFileSync(full, 'utf8');
  const after = fn(before);
  if (after !== before) {
    writeFileSync(full, after, 'utf8');
    console.log(`[vayu-patch] updated ${relPath}`);
  }
}

function replaceBrandText(src) {
  return src
    .replaceAll('AyuGram Desktop', 'Vayu')
    .replaceAll('AyuGram Preferences', 'Vayu Preferences')
    .replaceAll('AyuGram for Windows', 'Vayu for Windows')
    .replaceAll('AyuGram', 'Vayu')
    .replaceAll('ayugram.one', 'vayu.barbarik.dev')
    .replaceAll('https://update.ayugram.one/rc/current/desktop2', '')
    .replaceAll('https://api.exteragram.app/api/v1/profiles/compact', '')
    .replaceAll('https://docs.vayu.barbarik.dev', 'https://vayu.barbarik.dev')
    .replaceAll('docs.vayu.barbarik.dev', 'vayu.barbarik.dev')
    .replaceAll('https://translate.vayu.barbarik.dev', 'https://github.com/risumisra/Vayu-Desktop')
    .replaceAll('https://github.com/AyuGram/AyuGramDesktop/releases', 'https://github.com/risumisra/Vayu-Desktop/releases')
    .replaceAll('https://github.com/AyuGram', 'https://github.com/risumisra/Vayu-Desktop')
    .replaceAll('@ayugramchat', '@vayugramofficial')
    .replaceAll('@ayugram', '@vayugramofficial')
    .replaceAll('u"ayugramchat"_q', 'u"vayugramofficial"_q')
    .replaceAll('u"ayugram"_q', 'u"vayugramofficial"_q')
    .replaceAll('Radolyn Labs', 'Vayu')
    .replaceAll('exteraGram', 'Vayu')
    .replaceAll('\u2014', '-');
}

function replaceBrandInStringsFile(src) {
  return src
    .split(/\r?\n/)
    .map((line) => {
      const m = /^(\s*"[^"]+"\s*=\s*")(.*)(";\s*)$/.exec(line);
      if (!m) {
        return line;
      }
      return `${m[1]}${replaceBrandText(m[2])}${m[3]}`;
    })
    .join('\n');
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

patchFile('Telegram/SourceFiles/core/application.cpp', (src) =>
  replaceBrandText(src),
);

patchFile('Telegram/SourceFiles/window/main_window.cpp', (src) =>
  src
    .replaceAll('u"AyuGram"_q', 'u"Vayu"_q')
    .replaceAll('u"AyuGram Desktop"_q', 'u"Vayu"_q'),
);

patchFile('Telegram/SourceFiles/intro/intro_widget.cpp', (src) =>
  src.replace(
    '_footer->setText(u"AyuGram Desktop v%1"_q.arg(currentVersionText()));',
    '_footer->setText(u"Vayu 03.02.48"_q);',
  ),
);

patchFile('Telegram/SourceFiles/platform/win/windows_app_user_model_id.cpp', (src) =>
  src
    .replaceAll('L"AyuGram.AyuGramDesktop.Store"', 'L"Vayu.VayuDesktop.Store"')
    .replaceAll('L"AyuGram.AyuGramDesktop"', 'L"Vayu.VayuDesktop"')
    .replaceAll('AyuGram Desktop/AyuGram.lnk', 'Vayu/Vayu.lnk')
    .replaceAll('AyuGram for Windows/AyuGram.lnk', 'Vayu for Windows/Vayu.lnk')
    .replaceAll('AyuGramAlpha.lnk', 'VayuAlpha.lnk')
    .replaceAll('AyuGram.lnk', 'Vayu.lnk'),
);

patchFile('Telegram/SourceFiles/platform/win/specific_win.cpp', (src) =>
  src.replaceAll('\\\\AyuGram.lnk', '\\\\Vayu.lnk'),
);

patchFile('Telegram/SourceFiles/ayu/utils/rc_manager.cpp', (src) =>
  src
    .replaceAll('https://update.ayugram.one/rc/current/desktop2', '')
    .replaceAll('https://api.exteragram.app/api/v1/profiles/compact', '')
    .replace(
      'void RCManager::start() {',
      'void RCManager::start() {\n\treturn;',
    )
    .replace(/\b(?:DEBUG_)?LOG\(\("RCManager:/g, 'DEBUG_LOG(("VayuMeta:'),
);

patchFile('Telegram/SourceFiles/ayu/ui/ayu_logo.cpp', (src) =>
  src.replace('tdata/AyuGram-', 'tdata/Vayu-'),
);

patchFile('Telegram/SourceFiles/ayu/ui/settings/settings_other.cpp', (src) =>
  src
    .replace('BuildDonations(builder);', '')
    .replace('https://boosty.to/alexeyzavar', 'https://vayu.barbarik.dev'),
);

patchFile('Telegram/SourceFiles/ayu/ui/settings/settings_main.cpp', (src) =>
  replaceBrandText(src)
    .replace(
      '#include "ayu/ui/settings/settings_main.h"',
      '#include "ayu/ui/settings/settings_main.h"\n#include "vayu/vayu_preferences_dialog.h"',
    )
    .replace(
      'u"AyuGram Desktop v"_q\n\t\t\t\t\t\t+ QString::fromLatin1(AppVersionStr)',
      'u"Vayu 03.02.48"_q',
    )
    .replace(
      'u"Vayu v"_q\n\t\t\t\t\t\t+ QString::fromLatin1(AppVersionStr)',
      'u"Vayu 03.02.48"_q',
    )
    .replace(
      'builder.addSectionButton({\n\t\t.title = tr::ayu_CategoryOther(),',
      'builder.addButton({\n\t\t.id = u"vayu/features"_q,\n\t\t.title = rpl::single(u"Vayu Features & Privacy"_q),\n\t\t.icon = { &st::menuIconLock },\n\t\t.onClick = [=] {\n\t\t\tVayu::ShowVayuPreferencesDialog();\n\t\t},\n\t});\n\tbuilder.addSectionButton({\n\t\t.title = tr::ayu_CategoryOther(),',
    )
    .replace('u"Crowdin"_q', 'u"GitHub"_q'),
);

for (const file of walkFiles(join(target, 'Telegram/SourceFiles/ayu/ui/settings'), ['.cpp', '.h'])) {
  const before = readFileSync(file, 'utf8');
  const after = replaceBrandText(before);
  if (after !== before) {
    writeFileSync(file, after, 'utf8');
  }
}

for (const file of walkFiles(join(target, 'Telegram/SourceFiles/ayu'), ['.cpp', '.h'])) {
  const before = readFileSync(file, 'utf8');
  const after = before
    .replaceAll('u"AyuGram Desktop"_q', 'u"Vayu"_q')
    .replaceAll('u"AyuGram"_q', 'u"Vayu"_q')
    .replaceAll('LOG(("AyuGram', 'LOG(("Vayu')
    .replaceAll('LOG(("Ayu', 'LOG(("Vayu')
    .replaceAll('DEBUG_LOG(("Ayu', 'DEBUG_LOG(("Vayu');
  if (after !== before) {
    writeFileSync(file, after, 'utf8');
  }
}

for (const file of walkFiles(join(target, 'Telegram/SourceFiles/boxes'), ['.cpp', '.h'])) {
  const before = readFileSync(file, 'utf8');
  const after = before
    .replaceAll('u"AyuGram Desktop"_q', 'u"Vayu"_q')
    .replaceAll('u"AyuGram"_q', 'u"Vayu"_q');
  if (after !== before) {
    writeFileSync(file, after, 'utf8');
  }
}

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
    console.log('[vayu-patch] replaced app icons across resources');
  }
}

patchFile('Telegram/SourceFiles/settings/sections/settings_main.cpp', (src) =>
  src.replace('.keywords = { u"ayu"_q }', '.keywords = { u"vayu"_q }'),
);

const resourcesDir = join(target, 'Telegram/Resources');
const nightThemeZip = join(resourcesDir, 'night.tdesktop-theme');
if (existsSync(nightThemeZip)) {
  const stageDir = join(root, '.upstream/theme-stage');
  const srcZip = join(root, '.upstream/night-src.zip');
  rmSync(stageDir, { recursive: true, force: true });
  rmSync(srcZip, { force: true });
  mkdirSync(stageDir, { recursive: true });
  try {
    copyFileSync(nightThemeZip, srcZip);
    execSync(`powershell -NoProfile -Command "Add-Type -AssemblyName System.IO.Compression.FileSystem; [System.IO.Compression.ZipFile]::ExtractToDirectory('${srcZip}', '${stageDir}')"`, { stdio: 'inherit' });
    rmSync(srcZip, { force: true });
    const baseColorsPath = join(stageDir, 'colors.tdesktop-theme');
    const overrideMap = new Map();
    for (const line of readFileSync(join(root, 'native/vayu_theme.tdesktop-theme'), 'utf8').split(/\r?\n/)) {
      const m = /^([A-Za-z0-9_]+)\s*:\s*([^;]+);/.exec(line.trim());
      if (m) overrideMap.set(m[1], m[2].trim());
    }
    if (existsSync(baseColorsPath)) {
      const seen = new Set();
      const merged = readFileSync(baseColorsPath, 'utf8')
        .split(/\r?\n/)
        .map((line) => {
          const m = /^(\s*)([A-Za-z0-9_]+)(\s*:\s*)([^;]+)(;.*)$/.exec(line);
          if (!m) return line;
          const key = m[2];
          if (overrideMap.has(key)) {
            seen.add(key);
            return `${m[1]}${key}${m[3]}${overrideMap.get(key)}${m[5]}`;
          }
          return line;
        });
      for (const [k, v] of overrideMap.entries()) {
        if (!seen.has(k)) {
          merged.push(`${k}: ${v};`);
        }
      }
      writeFileSync(baseColorsPath, merged.join('\n'), 'utf8');
    }
    const blackPng = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
      'base64',
    );
    writeFileSync(join(stageDir, 'background.png'), blackPng);
    const outZip = join(root, '.upstream/night-vayu.zip');
    rmSync(outZip, { force: true });
    execSync(`powershell -NoProfile -Command "Add-Type -AssemblyName System.IO.Compression.FileSystem; [System.IO.Compression.ZipFile]::CreateFromDirectory('${stageDir}', '${outZip}')"`, { stdio: 'inherit' });
    copyFileSync(outZip, nightThemeZip);
    rmSync(outZip, { force: true });
    console.log('[vayu-patch] replaced embedded night.tdesktop-theme with Pure Black AMOLED');
  } finally {
    rmSync(stageDir, { recursive: true, force: true });
    rmSync(srcZip, { force: true });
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
    vayu/vayu_config.h
    vayu/vayu_config.cpp
    vayu/vayu_security.h
    vayu/vayu_security.cpp
    vayu/vayu_plain_fonts.h
    vayu/vayu_plain_fonts.cpp
    vayu/vayu_quiet_media.h
    vayu/vayu_quiet_media.cpp
    vayu/vayu_pulse_scheduler.h
    vayu/vayu_pulse_scheduler.cpp
    vayu/vayu_analytics.h
    vayu/vayu_analytics.cpp
    vayu/vayu_custom_emoji.h
    vayu/vayu_custom_emoji.cpp
    vayu/vayu_telemetry.h
    vayu/vayu_telemetry.cpp
    vayu/vayu_crash.h
    vayu/vayu_crash.cpp
    vayu/vayu_updater.h
    vayu/vayu_updater.cpp
    vayu/vayu_preferences_dialog.h
    vayu/vayu_preferences_dialog.cpp
)
set(vayu_src_paths
    \${src_loc}/vayu/vayu_config.cpp
    \${src_loc}/vayu/vayu_security.cpp
    \${src_loc}/vayu/vayu_plain_fonts.cpp
    \${src_loc}/vayu/vayu_quiet_media.cpp
    \${src_loc}/vayu/vayu_pulse_scheduler.cpp
    \${src_loc}/vayu/vayu_analytics.cpp
    \${src_loc}/vayu/vayu_custom_emoji.cpp
    \${src_loc}/vayu/vayu_telemetry.cpp
    \${src_loc}/vayu/vayu_crash.cpp
    \${src_loc}/vayu/vayu_updater.cpp
    \${src_loc}/vayu/vayu_preferences_dialog.cpp
)
set_source_files_properties(\${vayu_src_paths} PROPERTIES SKIP_PRECOMPILE_HEADERS ON)
`;
  let out = src.replace('set(ayugram_files', `${block}\nset(ayugram_files`);
  out = out.replace('${ayugram_files}', '${ayugram_files}\n    ${vayu_files}');
  out = out.replace(
    'target_include_directories(Telegram PRIVATE ${src_loc})',
    'target_include_directories(Telegram PRIVATE ${src_loc})\nif (WIN32)\n    target_link_libraries(Telegram PRIVATE dnsapi runtimeobject)\nendif()',
  );
  return out;
});

patchFile('Telegram/SourceFiles/ayu/ayu_infra.cpp', (src) => {
  if (src.includes('vayu/vayu_telemetry.h')) {
    return src;
  }
  let out = src.replace(
    '#include "ayu/ayu_infra.h"',
    '#include "ayu/ayu_infra.h"\n#include "vayu/vayu_config.h"\n#include "vayu/vayu_crash.h"\n#include "vayu/vayu_telemetry.h"',
  );
  out = out.replace(
    'AyuLanguage::currentInstance()->fetchLanguage(id, baseId);',
    'Q_UNUSED(id); Q_UNUSED(baseId);',
  );
  out = out.replace(
    'InitTranslator();',
    'InitTranslator();\n\tconst auto &vcfg = Vayu::VayuConfigStore::instance().data();\n\tVayu::TelemetryFlags vflags;\n\tvflags.themeMode = vcfg.themeMode;\n\tvflags.railMode = vcfg.railDisplayMode;\n\tvflags.chatLockInUse = !vcfg.lockedChatIds.isEmpty() || !vcfg.unifiedRealPinHash.isEmpty();\n\tvflags.decoyConfigured = vcfg.enableDecoyPin && !vcfg.unifiedDecoyPinHash.isEmpty();\n\tvflags.quietViewOnce = vcfg.quietViewOnce;\n\tvflags.plainFonts = vcfg.plainFontsNames || vcfg.plainFontsMessages;\n\tvflags.customEmojis = vcfg.customEmojisEnabled;\n\tVayu::SendAnonymousStartupPing(vcfg.anonymousUsageStats, vflags);\n\tVayu::PromptPendingCrashReportIfAny(vcfg.crashReportsEnabled);',
  );
  return out;
});

console.log(`[vayu-patch] completed native Vayu Desktop rebrand inside ${target}`);
