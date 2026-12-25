// Turns the text of one file into workflows, or says why it can't.
import { looksLikeWorkflow } from '../rules/workflow.js';

export const MAX_BYTES = 5_000_000;

/** An export holds one workflow, or a list of them (n8n's "export all"). */
export function readWorkflows(file, text) {
  let data;
  try { data = JSON.parse(text); }
  catch { return { workflows: [], problem: `${file} isn’t a valid JSON file.` }; }
  const found = (Array.isArray(data) ? data : [data]).filter(looksLikeWorkflow);
  return found.length
    ? { workflows: found.map(workflow => ({ file, workflow })) }
    : { workflows: [], problem: `${file} doesn’t look like a workflow exported from n8n.` };
}
