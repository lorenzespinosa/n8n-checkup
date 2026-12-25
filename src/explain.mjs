// Turns the rules' findings into plain fixes, most important first.
import { isStickyNote } from '../rules/workflow.js';

const count = (n, one, many) => (n === 1 ? one : many.replace('#', n));
const numberIn = finding => /\d+/.exec(finding.detail)[0];
const short = text => (text.length > 40 ? `${text.slice(0, 39)}…` : text);

// Where a password or key sits in a step. The value itself is never shown.
function placeOf(detail) {
  const inUrl = /in the '(.+)' URL query/s.exec(detail);
  if (inUrl) return `in the web address, after “${short(inUrl[1])}=”`;
  const inField = /in parameter '(.+)'/s.exec(detail);
  if (inField) return `in the “${short(inField[1])}” field`;
  return detail.includes('Authorization') ? 'in the Authorization header' : 'somewhere in its settings';
}

const FIXES = [
  {
    category: 'credential-hygiene', match: /./,
    title: n => count(n, 'A step seems to have a password or key written in it', '# steps seem to have a password or key written in them'),
    why: 'Anyone who opens this workflow, or gets a copy of the file, can read it.',
    how: 'Save it in n8n under Credentials and select it in the step. Then get a new key and cancel the old one, because copies of this workflow still contain it.',
    place: placeOf,
  },
  {
    category: 'error-handling', match: /no error branch/,
    title: n => count(n, 'One step can stop the whole run', '# steps can stop the whole run'),
    why: 'If it fails, everything after it is skipped.', whyMany: 'If one of them fails, everything after it is skipped.',
    how: 'In the step’s Settings, change On Error to “Continue (using error output)”. Connect that output to a step that tells someone.',
  },
  {
    category: 'error-handling', match: /no error workflow/,
    title: () => 'There’s no error workflow',
    why: 'n8n can start a second workflow whenever this one fails, so someone hears about it.',
    how: 'Build one that starts with an Error Trigger and sends a message. Then choose it in this workflow’s Settings, under Error Workflow.',
  },
  {
    category: 'hygiene', match: /not connected/,
    title: n => count(n, 'One step isn’t connected to anything', '# steps aren’t connected to anything'),
    why: 'It never runs, so either a connection is missing or it’s left over.', whyMany: 'They never run, so either a connection is missing or they’re left over.',
    how: 'Connect it or delete it.', howMany: 'Connect them or delete them.',
  },
  {
    category: 'complexity', match: /workflow has \d+ nodes/,
    title: (n, finding, workflow) => `This workflow has ${numberIn(finding)} steps${workflow.nodes.some(isStickyNote) ? ', counting notes' : ''}`,
    why: 'Past about 25, it’s hard to see what a change will affect.',
    how: 'Move steps that belong together into their own workflow, and call it with Execute Sub-workflow.',
  },
  {
    category: 'complexity', match: /longest dependency chain/,
    title: (n, finding) => `The longest path is ${numberIn(finding)} steps in a row`,
    why: 'When one step near the end fails, it takes longer to find out why.',
    how: 'Split it into smaller workflows that you can run and test one at a time.',
  },
  {
    category: 'complexity', match: /packs \d+ expressions/,
    title: (n, finding) => `One field has ${numberIn(finding)} expressions in it`,
    why: 'When the result is wrong, it’s hard to tell which part caused it.',
    how: 'Work out the pieces in an Edit Fields step first, then use the results here.',
  },
  {
    category: 'hygiene', match: /disabled/,
    title: n => count(n, 'One step is turned off', '# steps are turned off'),
    why: 'The next person can’t tell if that’s on purpose.',
    how: 'Delete it or turn it back on.', howMany: 'Delete them or turn them back on.',
  },
  {
    category: 'naming', match: /./,
    title: n => count(n, 'One step still has its default name', '# steps still have their default names'),
    why: 'A name like “HTTP Request1” doesn’t say what the step does.',
    how: 'Rename it after its job, like “Get new orders”.', howMany: 'Rename each one after its job, like “Get new orders”.',
  },
  {
    category: 'hygiene', match: /sticky note/,
    title: n => count(n, 'One note is empty', '# notes are empty'),
    why: 'It was probably meant to explain something.', whyMany: 'They were probably meant to explain something.',
    how: 'Write what it was for, or delete it.', howMany: 'Write what they were for, or delete them.',
  },
];

/** @returns {{title: string, why: string, how: string, steps: {name: string, places: string[]}[]}[]} */
export function fixesFor(categories, workflow) {
  return FIXES.flatMap(fix => {
    const { findings } = categories.find(category => category.id === fix.category);
    const matching = findings.filter(finding => fix.match.test(finding.detail));
    if (!matching.length) return [];
    const byStep = Map.groupBy(matching.filter(finding => finding.node !== undefined), finding => finding.node);
    // Steps can share a name. For everything except keys, each finding is its own step.
    const n = fix.place ? byStep.size : matching.length;
    return [{
      title: fix.title(n, matching[0], workflow),
      why: (n > 1 && fix.whyMany) || fix.why,
      how: (n > 1 && fix.howMany) || fix.how,
      steps: [...byStep].map(([name, found]) => ({ name, places: fix.place ? found.map(finding => fix.place(finding.detail)) : [] })),
    }];
  });
}
