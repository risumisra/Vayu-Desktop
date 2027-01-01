import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = process.cwd();
const errors = [];

function walk(dir, exts) {
  const results = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) {
      results.push(...walk(full, exts));
    } else if (exts.some((ext) => entry.endsWith(ext))) {
      results.push(full);
    }
  }
  return results;
}

const rustFiles = walk(resolve(root, 'src-tauri/src'), ['.rs']);
const tsFiles = walk(resolve(root, 'src/vayu'), ['.ts', '.tsx', '.css']);
const docFiles = [resolve(root, 'README.md')];

for (const file of [...rustFiles, ...tsFiles]) {
  const text = readFileSync(file, 'utf8');
  const lines = text.split(/\r?\n/);
  lines.forEach((line, idx) => {
    const withoutStrings = line
      .replace(/https?:\/\/[^\s"'`)]+/g, '')
      .replace(/ipc:[^\s"'`)]+/g, '')
      .replace(/vayu:\/\/[^\s"'`)]+/g, '')
      .replace(/"(?:\\.|[^"\\])*"/g, '""')
      .replace(/'(?:\\.|[^'\\])*'/g, "''");
    if (withoutStrings.includes('//') || withoutStrings.includes('/*') || withoutStrings.includes('*/')) {
      errors.push(`Inline comment found in ${file}:${idx + 1}`);
    }
  });
}

const forbiddenUi = [/\bexteragram\b/i, /\bayugram\b/i, /@exteraplugins/i, /\u2014/];
for (const file of [...tsFiles, ...rustFiles, ...docFiles]) {
  const text = readFileSync(file, 'utf8');
  for (const re of forbiddenUi) {
    if (re.test(text)) {
      errors.push(`Forbidden token ${re} found in ${file}`);
    }
  }
  const stripped = text
    .replace(/com\.barbarik\.vayu\.desktop/g, '')
    .replace(/https:\/\/vayu\.barbarik\.dev[^\s"'`)]*/g, '')
    .replace(/vayu\.barbarik\.dev[^\s"'`)]*/g, '')
    .replace(/vayu\\\.barbarik\\\.dev[^\s"'`)]*/g, '');
  if (/barbarik/i.test(stripped)) {
    errors.push(`Unexpected Barbarik credit found in ${file}`);
  }
}

const secretPatterns = [
  /TELEGRAM_API_HASH\s*[:=]\s*['"][a-f0-9]{16,}['"]/i,
  /VAYU_STATS_TOKEN\s*[:=]\s*['"][^'"]{8,}['"]/i,
  /shauryaforuh@gmail\.com/i,
];
for (const file of [...rustFiles, ...tsFiles, ...docFiles]) {
  const text = readFileSync(file, 'utf8');
  for (const re of secretPatterns) {
    if (re.test(text)) {
      errors.push(`Potential secret/email leak ${re} in ${file}`);
    }
  }
}

if (errors.length > 0) {
  console.error('Compliance audit failed:');
  for (const e of errors) {
    console.error(` - ${e}`);
  }
  process.exit(1);
}

console.log(`Compliance audit passed (${rustFiles.length} Rust, ${tsFiles.length} Vayu UI, ${docFiles.length} doc files checked).`);
