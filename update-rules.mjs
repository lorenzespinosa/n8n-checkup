// Copies the scoring rules from n8n-audit at one exact commit, so this page and the command-line tool agree.
//   node update-rules.mjs --check     compare rules/ with the commit in package.json
//   node update-rules.mjs <commit>    move to another commit
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';

const FILES = ['score.js', 'workflow.js', ...['complexity', 'credentials', 'error-handling', 'hygiene', 'naming'].map(name => `scoring/${name}.js`)];
const at = path => new URL(path, import.meta.url);
const settings = JSON.parse(await readFile(at('package.json'), 'utf8'));
const argument = process.argv[2];
const checking = argument === '--check';
const commit = checking || !argument ? settings.rules.commit : argument;
if (!/^[0-9a-f]{7,40}$/.test(commit)) throw new Error('Give a commit id from n8n-audit.');

async function original(file) {
  const response = await fetch(`https://raw.githubusercontent.com/${settings.rules.repo}/${commit}/src/${file}`);
  if (!response.ok) throw new Error(`${file}: GitHub answered ${response.status}`);
  return response.text();
}

const texts = await Promise.all(FILES.map(original));
if (checking) {
  const copies = await Promise.all(FILES.map(file => readFile(at(`rules/${file}`), 'utf8')));
  const changed = FILES.filter((file, i) => copies[i] !== texts[i]);
  if (changed.length) throw new Error(`Different from ${commit}: ${changed.join(', ')}`);
  console.log(`rules/ matches n8n-audit ${commit}`);
} else {
  for (const [i, file] of FILES.entries()) {
    await mkdir(dirname(at(`rules/${file}`).pathname), { recursive: true });
    await writeFile(at(`rules/${file}`), texts[i]);
  }
  await writeFile(at('package.json'), `${JSON.stringify({ ...settings, rules: { ...settings.rules, commit } }, null, 2)}\n`);
  console.log(`rules/ is now n8n-audit ${commit}`);
}
