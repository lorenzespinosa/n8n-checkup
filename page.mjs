// The page. Files are read and checked here, in the browser. Nothing is sent.
import { scoreWorkflow } from './rules/score.js';
import { isStickyNote } from './rules/workflow.js';
import { EXAMPLES } from './src/examples.mjs';
import { fixesFor } from './src/explain.mjs';
import { drawMap } from './src/map.mjs';
import { MAX_BYTES, readWorkflows } from './src/read.mjs';

const LABELS = {
  'error-handling': 'Handles failures', 'credential-hygiene': 'Keeps keys safe', naming: 'Clear names', complexity: 'Easy to follow', hygiene: 'No leftovers',
};
const STEPS_SHOWN = 6;
const $ = id => document.getElementById(id);

function make(tag, text, className) {
  const element = document.createElement(tag);
  if (text !== undefined) element.textContent = text;
  if (className) element.className = className;
  return element;
}

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

function check({ file, workflow }) {
  const { score, categories } = scoreWorkflow(workflow);
  return { name: workflow.name || file, workflow, score, categories, fixes: fixesFor(categories, workflow) };
}

function stepList(steps) {
  const list = make('ul', undefined, 'names');
  list.append(...steps.map(({ name, places }) => {
    const item = make('li');
    item.append(make('b', name), places.length ? ` ${places.join(' and ')}` : '');
    return item;
  }));
  return list;
}

const namesIn = fix => new Set(fix?.steps.map(step => step.name));

// Pointing at a fix lights up its steps on the map. Otherwise the first fix stays lit.
function fixItem(fix, first, light) {
  const item = make('li');
  item.append(make('h3', fix.title), make('p', fix.why), make('p', fix.how, 'how'));
  if (fix.steps.length) {
    item.append(stepList(fix.steps.slice(0, STEPS_SHOWN)));
    if (fix.steps.length > STEPS_SHOWN) {
      const more = make('details');
      more.append(make('summary', `${fix.steps.length - STEPS_SHOWN} more`), stepList(fix.steps.slice(STEPS_SHOWN)));
      item.append(more);
    }
    item.addEventListener('pointerenter', () => light(namesIn(fix)));
    item.addEventListener('pointerleave', () => light(namesIn(first)));
  }
  return item;
}

function show(result) {
  const { name, workflow, score, categories, fixes } = result;
  $('name').textContent = name;
  $('size').textContent = plural(workflow.nodes.filter(node => !isStickyNote(node)).length, 'step');
  const light = drawMap($('map'), workflow, new Set(fixes.flatMap(fix => fix.steps.map(step => step.name))));
  $('score').textContent = score;
  $('bars').replaceChildren(...categories.map(category => {
    const row = make('tr');
    const label = make('th', LABELS[category.id]);
    label.scope = 'row';
    const bar = make('span', undefined, 'bar');
    const fill = make('i');
    fill.style.width = `${(category.score / category.max) * 100}%`;
    bar.append(fill);
    const cell = make('td');
    cell.append(bar);
    row.append(label, cell, make('td', category.score, 'count'));
    return row;
  }));
  $('fixes-title').textContent = fixes.length ? 'What to fix, most important first' : 'Nothing to fix here';
  $('clean').hidden = fixes.length > 0;
  $('fixes').replaceChildren(...fixes.map(fix => fixItem(fix, fixes[0], light)));
  light(namesIn(fixes[0]));
}

function pickButton(label, result) {
  const button = make('button', label, 'pick');
  button.type = 'button';
  button.addEventListener('click', () => choose(button, result));
  return button;
}

function choose(button, result) {
  for (const pick of document.querySelectorAll('.pick')) pick.setAttribute('aria-pressed', String(pick === button));
  show(result);
}

async function readFile(file) {
  if (file.size > MAX_BYTES) return { workflows: [], problem: `${file.name} is over 5 MB, which is too large to check here.` };
  try { return readWorkflows(file.name, await file.text()); }
  catch { return { workflows: [], problem: `${file.name} couldn’t be opened.` }; }
}

function tryCheck(entry) {
  try { return { result: check(entry) }; }
  catch (error) { console.error(error); return { problem: `${entry.file} couldn’t be checked.` }; }
}

function showProblems(problems) {
  const extra = problems.length - 3;
  $('error').textContent = [...problems.slice(0, 3), ...(extra > 0 ? [`${plural(extra, 'more file')} couldn’t be read.`] : [])].join(' ');
  $('error').hidden = !problems.length;
}

async function checkFiles(files) {
  if (!files.length) return;
  const read = await Promise.all([...files].map(readFile));
  const checked = read.flatMap(({ workflows }) => workflows).map(tryCheck);
  showProblems([...read, ...checked].flatMap(({ problem }) => problem ?? []));
  const results = checked.flatMap(({ result }) => result ?? []).sort((a, b) => a.score - b.score);
  if (!results.length) return;
  const buttons = results.map(result => {
    const button = pickButton(result.name, result);
    button.append(make('span', result.score));
    return button;
  });
  $('yours').replaceChildren(...buttons);
  $('yours').hidden = false;
  choose(buttons[0], results[0]);
  const [first] = results;
  $('announce').textContent = `Checked ${plural(results.length, 'workflow')}. ${first.name}: ${first.score} out of 100, ${plural(first.fixes.length, 'thing')} to fix.`;
  $('desk').scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
}

const carriesFiles = event => event.dataTransfer?.types.includes('Files');
document.addEventListener('dragover', event => {
  if (!carriesFiles(event)) return;
  event.preventDefault();
  $('drop').classList.add('over');
});
document.addEventListener('dragleave', event => { if (!event.relatedTarget) $('drop').classList.remove('over'); });
document.addEventListener('drop', event => {
  if (!carriesFiles(event)) return;
  event.preventDefault();
  $('drop').classList.remove('over');
  checkFiles(event.dataTransfer.files);
});
$('files').addEventListener('change', async () => { await checkFiles($('files').files); $('files').value = ''; });

const examples = EXAMPLES.map(({ label, workflow }) => pickButton(label, check({ file: label, workflow })));
$('examples').append(...examples);
examples[0].click();
