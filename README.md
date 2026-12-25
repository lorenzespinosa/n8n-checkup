# n8n Checkup

**[Try it](https://lorenzespinosa.com/n8n-checkup/)**

Drop in a workflow exported from n8n. You'll see what could break, what to fix first and a score out of 100.

To get the file, open the workflow in n8n, click the ⋯ menu and choose Download. You can check several at once, and the lowest score comes first.

## What it checks

Each part is worth 20 points.

| Part | What earns the points |
| --- | --- |
| Handles failures | Steps that make web requests, run code or use a database have a plan for when they fail, and the workflow has an error workflow. App steps like Slack and Gmail aren't checked for this |
| Keeps keys safe | No passwords or keys are written in the steps |
| Clear names | Steps are named after what they do |
| Easy to follow | The workflow isn't too long, and no single field does too much |
| No leftovers | Nothing is unconnected, turned off or empty |

The list of fixes starts with the most serious one. That matters more than the score: a workflow can have a password written in it and still score well.

It reads the file but doesn't run it, so a high score doesn't prove the workflow does its job. It can also miss a key, or flag something that isn't one.

## Your file stays in your browser

There's no server and no upload. The page's [security policy](index.html) also blocks it from sending data. If it finds a password or key, it tells you which step has it and never shows it.

## How it works

| Part | What it does |
| --- | --- |
| [`rules/`](rules) | The scoring rules, copied unchanged from [n8n-audit](https://github.com/lorenzespinosa/n8n-audit) |
| [`src/explain.mjs`](src/explain.mjs) | Turns findings into plain fixes, most important first |
| [`src/map.mjs`](src/map.mjs) | Draws the workflow and marks the steps that need work |
| [`src/read.mjs`](src/read.mjs) | Reads the files and explains the ones it can't use |
| [`src/examples.mjs`](src/examples.mjs) | Four made-up workflows |

To score workflows from a terminal or in CI, use n8n-audit. The scores are the same.

## Run it yourself

The page has no build step. Serve the folder with any web server, for example `python3 -m http.server`. It uses the shared styles of [lorenzespinosa.com](https://lorenzespinosa.com), so it looks plain anywhere else.

`npm run rules:check` confirms that `rules/` still matches n8n-audit, and `npm run rules:update -- <commit>` moves to another version. You need Node.js 22 or newer.

## License

[MIT](LICENSE)
