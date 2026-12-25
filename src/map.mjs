// Draws a small map of the workflow from the positions n8n saves with each step.
import { baseType, isStickyNote, isTriggerLike, targetsOf } from '../rules/workflow.js';

const SVG = 'http://www.w3.org/2000/svg';
const MAX_LINES = 2000;
const ICONS = {
  trigger: 'M13 3 5 14h6l-1 7 8-11h-6Z',
  web: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm-9 9h18M12 3c3 3 3 15 0 18-3-3-3-15 0-18Z',
  code: 'm8 7-5 5 5 5m8-10 5 5-5 5',
  data: 'M4 6c0-4 16-4 16 0v12c0 4-16 4-16 0Zm0 0c0 4 16 4 16 0M4 12c0 4 16 4 16 0',
  other: 'M5 8h14M5 12h14M5 16h9',
};
const KINDS = { httprequest: 'web', graphql: 'web', code: 'code', function: 'code', postgres: 'data', mysql: 'data', mongodb: 'data', supabase: 'data', redis: 'data', googlesheets: 'data', airtable: 'data' };

function draw(tag, attributes) {
  const element = document.createElementNS(SVG, tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  return element;
}

function icon(node) {
  const svg = draw('svg', { viewBox: '0 0 24 24' });
  svg.append(draw('path', { d: ICONS[isTriggerLike(node) ? 'trigger' : KINDS[baseType(node)] ?? 'other'] }));
  return svg;
}

// Positions as percentages of the map. A file without positions gets a simple grid.
function place(nodes) {
  const spots = nodes.map(({ position }, i) => (Array.isArray(position) && position.slice(0, 2).every(Number.isFinite) && position.length > 1
    ? [position[0], position[1]] : [(i % 6) * 220, Math.floor(i / 6) * 200]));
  const range = axis => spots.reduce(([low, high], spot) => [Math.min(low, spot[axis]), Math.max(high, spot[axis])], [Infinity, -Infinity]);
  const [left, right] = range(0);
  const [top, bottom] = range(1);
  const share = (value, low, high) => (high > low ? ((value - low) / (high - low)) * 100 : 50);
  return { width: right - left, height: bottom - top, spots: spots.map(([x, y]) => [share(x, left, right), share(y, top, bottom)]) };
}

/** Fills `box` and returns a function that lights up steps by name. */
export function drawMap(box, workflow, flagged) {
  const nodes = workflow.nodes.filter(node => !isStickyNote(node));
  box.hidden = !nodes.length;
  if (!nodes.length) { box.replaceChildren(); return () => {}; }

  const { width, height, spots } = place(nodes);
  const different = axis => new Set(spots.map(spot => Math.round(spot[axis] / 4))).size;
  const columns = different(0);
  box.dataset.size = columns <= 5 && nodes.length <= 12 ? 'named' : columns <= 10 && nodes.length <= 60 ? 'plain' : 'dots';
  box.style.setProperty('--rows', different(1));
  box.style.aspectRatio = Math.min(3.2, Math.max(1.3, (width + 200) / (height + 200)));

  const spotOf = new Map(nodes.map((node, i) => [node.name, spots[i]]));
  const lines = draw('svg', { viewBox: '0 0 100 100', preserveAspectRatio: 'none', class: 'lines' });
  const paths = nodes.flatMap(node => targetsOf(workflow.connections, node.name).filter(to => spotOf.has(to)).map(to => {
    const [[x1, y1], [x2, y2]] = [spotOf.get(node.name), spotOf.get(to)];
    const middle = (x1 + x2) / 2;
    return `M${x1} ${y1}C${middle} ${y1} ${middle} ${y2} ${x2} ${y2}`;
  }));
  lines.append(draw('path', { d: paths.slice(0, MAX_LINES).join('') }));

  const steps = nodes.map((node, i) => {
    const step = document.createElement('span');
    step.className = 'step';
    step.classList.toggle('flagged', flagged.has(node.name));
    step.classList.toggle('starts', isTriggerLike(node));
    step.classList.toggle('off', node.disabled === true);
    step.style.left = `${spots[i][0]}%`;
    step.style.top = `${spots[i][1]}%`;
    const name = document.createElement('b');
    name.textContent = node.name;
    step.append(icon(node), name);
    return step;
  });

  const inner = document.createElement('div');
  inner.className = 'steps-map';
  inner.append(lines, ...steps);
  box.replaceChildren(inner);
  const marked = nodes.filter(node => flagged.has(node.name)).length;
  box.setAttribute('aria-label', `Map of the workflow. ${nodes.length} ${nodes.length === 1 ? 'step' : 'steps'}, ${marked || 'none'} marked.`);
  return names => nodes.forEach((node, i) => steps[i].classList.toggle('lit', names.has(node.name)));
}
