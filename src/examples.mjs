// Four made-up workflows, in the same shape n8n exports them.
const TYPES = {
  form: 'webhook', schedule: 'scheduleTrigger', http: 'httpRequest', code: 'code', fields: 'set', check: 'if',
  database: 'postgres', slack: 'slack', email: 'gmail', page: 'html',
};

const step = (name, kind, position, extra = {}) => ({
  parameters: {}, ...extra, id: name.toLowerCase().replace(/\W+/g, '-'), name, type: `n8n-nodes-base.${TYPES[kind]}`, typeVersion: 1, position,
});

// links: [from, to] or [from, to, output]
function workflow(name, nodes, links, settings = {}) {
  const connections = {};
  for (const [from, to, output = 0] of links) {
    connections[from] ??= { main: [] };
    while (connections[from].main.length <= output) connections[from].main.push([]);
    connections[from].main[output].push({ node: to, type: 'main', index: 0 });
  }
  return { name, nodes, connections, settings, active: false };
}

const inOrder = names => names.slice(1).map((name, i) => [names[i], name]);

const lead = workflow('Website lead to CRM', [
  step('Website form', 'form', [0, 100], { parameters: { httpMethod: 'POST', path: 'lead' } }),
  step('HTTP Request', 'http', [220, 100], { parameters: { url: 'https://crm.example.com/contacts', headerParameters: { parameters: [{ name: 'Authorization', value: 'Bearer made-up-key-for-this-demo' }] } } }),
  step('If', 'check', [440, 100]),
  step('HTTP Request1', 'http', [660, 0], { parameters: { method: 'POST', url: 'https://crm.example.com/contacts?api_key=made-up-key-for-this-demo' } }),
  step('Slack', 'slack', [660, 200], { parameters: { text: '=Already a client: {{ $json.name }}' } }),
  step('Old field map', 'fields', [220, 300], { disabled: true }),
], [['Website form', 'HTTP Request'], ['HTTP Request', 'If'], ['If', 'HTTP Request1'], ['If', 'Slack', 1]]);

const PAYMENT = ['Payment received', 'Check the amount', 'Settle payment', 'Save to ledger', 'Email receipt'];
const payment = workflow('Payment to ledger', [
  step(PAYMENT[0], 'form', [0, 0]),
  step(PAYMENT[1], 'code', [220, 0], { parameters: { jsCode: 'return items.filter(item => item.json.amount > 0);' } }),
  step(PAYMENT[2], 'http', [440, 0], { parameters: { method: 'POST', url: 'https://payments.example.com/settle' } }),
  step(PAYMENT[3], 'database', [220, 200], { parameters: { operation: 'insert', table: 'ledger' } }),
  step(PAYMENT[4], 'email', [440, 200]),
], inOrder(PAYMENT));

const reportSteps = [
  ['First of the month', 'schedule'],
  ...['North', 'South', 'East', 'West', 'Coast', 'Valley', 'Lakes', 'Hills'].flatMap(area => [
    [`Get ${area} sales`, 'http'], [`Clean ${area} rows`, 'fields'], [`Add ${area} tax`, 'fields'], [`Total ${area}`, 'fields'], [`Save ${area} total`, 'fields'],
  ]),
  ['Combine totals', 'fields'], ['Build the report', 'page'], ['Email the report', 'email'],
];
const report = workflow('Month-end sales report', reportSteps.map(([name, kind], i) => {
  const row = Math.floor(i / 9);
  const column = row % 2 ? 8 - (i % 9) : i % 9;
  const extra = kind === 'http' ? { onError: 'continueRegularOutput', parameters: { url: 'https://sales.example.com/export' } }
    : kind === 'page' ? { parameters: { html: '=<p>{{ $json.north }} {{ $json.south }} {{ $json.east }} {{ $json.west }} {{ $json.coast }} {{ $json.valley }}</p>' } } : {};
  return step(name, kind, [column * 200, row * 200], extra);
}), inOrder(reportSteps.map(([name]) => name)), { errorWorkflow: 'made-up-id' });

const sync = workflow('Nightly contact sync', [
  step('Every night', 'schedule', [0, 100]),
  step('Get new contacts', 'http', [220, 100], { onError: 'continueErrorOutput', parameters: { url: 'https://crm.example.com/contacts' } }),
  step('Tidy phone numbers', 'fields', [440, 0]),
  step('Save contacts', 'database', [660, 0], { onError: 'continueErrorOutput', parameters: { operation: 'upsert', table: 'contacts' } }),
  step('Tell the team', 'slack', [660, 200]),
], [['Every night', 'Get new contacts'], ['Get new contacts', 'Tidy phone numbers'], ['Get new contacts', 'Tell the team', 1], ['Tidy phone numbers', 'Save contacts'], ['Save contacts', 'Tell the team', 1]], { errorWorkflow: 'made-up-id' });

export const EXAMPLES = [
  { label: 'Keys left inside', workflow: lead },
  { label: 'No plan for failure', workflow: payment },
  { label: 'Too long to follow', workflow: report },
  { label: 'Nothing to fix', workflow: sync },
];
