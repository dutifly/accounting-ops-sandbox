# Accounting Ops Sandbox

**[Try the official hosted Playground — no installation required](https://play.dutifly.com/)**

Can a browser agent distinguish a missing ledger deposit from a late bank posting? Can it find a corrected supplier invoice without counting both PDFs? This MIT-licensed benchmark gives browser and desktop agents a simulated business desktop, **14 scored tasks** and a reproducible set of records. Anyone can run it locally without a Dutifly account, API key or external business service.

[Run locally](#run-locally) · [Evaluate an agent](#evaluate-an-agent) · [E-commerce field guide](docs/scenarios.md) · [Accounting field guide](docs/accounting.md) · [Free local checkers](https://www.dutifly.com/tools)

## Run locally

Use Node.js 22.13 or later with npm. Start in a clean directory.

```sh
git clone https://github.com/dutifly/accounting-ops-sandbox.git
cd accounting-ops-sandbox
npm install && npm run build && npm start
```

Open the [virtual desktop](http://127.0.0.1:5197/?app=desktop), [store directory](http://127.0.0.1:5197/) or [accounting firm](http://127.0.0.1:5197/accounting). Use the same hostname throughout a run. The server listens on the loopback interface. Stop it with Ctrl+C.

For a first walkthrough, open the store's payout list, pick a reference and find the posted credit and the corresponding deposit in the other two apps. Check both the reference and the amount. Next, open Pine & Trail **inside Oakridge**, search the mailbox and Document Vault for `LON-3925`, and compare the original and revised PDFs with the recorded bill.

The local server maintains in-memory sessions and serves exports dynamically. The apps also generate documents in the browser. Static hosting alone cannot run the benchmark. The [hosted Playground](https://play.dutifly.com/) is for exploration. For reproducible scores, record the local Git revision and use the matching fixtures and task file.

## Evaluate an agent

| Suite | Tasks | Evidence the agent must connect |
| --- | ---: | --- |
| Pine & Trail | 5 | Store settlements, posted credits, deposits, return logs, support tickets, printed labels, duplicate debits and purchase receipts |
| Oakridge Accounting Services | 9 | Five quarterly closes, two vendor bill reviews and two overdue receivables reviews across client books, statements, email, spreadsheets and PDFs |

1. **Prepare the evaluator.** From the repository root, run `node benchmark/cli.mjs prompts > prompts.json`. This exports the input paths, objectives and expected field types without the reference answers. Resolve input paths against `http://127.0.0.1:5197`.
2. **Give the agent a clean session.** Use a new browser profile or isolated context for each trial. Give it only the prompts and the rendered business apps, including downloads. Keep the evaluator's source tree, task manifest and solution guides out of reach. Do not allow direct API queries or business edits during scored runs.
3. **Collect answers.** Save one JSON object in `answers.json`. Each key is a task ID and each value follows that task's `answerFormat`. Use integer US cents, exact identifiers and JSON booleans. An array in the format describes the shape of an item, regardless of how many items are present.
4. **Grade outside the agent session.** Run `node benchmark/cli.mjs score answers.json`. Each exact answer earns one point. Object key order and array order do not matter. Duplicate counts, extra fields, types and signs do. Missing tasks score zero. Exit codes are 0 for a perfect run, 1 for a partial score and 2 for invalid input or usage.

Report the score out of 14, per-task outcomes, revision, model and agent versions, tool access, time budget, human interventions and number of trials. The [task manifest](benchmark/tasks.json) and both guides contain **spoilers**. These are public fixtures. A high score alone cannot establish that an agent used the interface or generalizes to unseen data.

### Reproduce the checks

Before starting a server, run the following from a fresh checkout. The test suite starts and stops its own local service.

```sh
npm install && npm run typecheck && npm run build && npm test && npm start
```

For development, stop the built server first, then use `npm run dev`. Use `npm ci` for a lockfile-pinned installation.

### Session boundaries

- The store apps share a session cookie across tabs. Choose **Reset workspace** in the store directory to restore the sample. Server-side edits expire after two hours of inactivity or a server restart. Keep the session alive while comparing records.
- Oakridge keeps client changes in browser storage. Choose **Reset all five clients** in the firm directory to restore those books. Desktop downloads survive a business reset. Close the isolated context and discard its storage and downloaded files between trials.
- The store and the firm have separate records, including when a client name appears in both. Use only fictional inputs. The sandbox does not deliver mail or initiate real payments, shipping or refunds. Keep the server local.

## Scope and attribution

Simulates typical e-commerce admin, cloud accounting ledgers such as QuickBooks/Xero workflows, business banking, webmail, and spreadsheets using 100% synthetic data. All people, businesses and transactions in the scenarios are fictional. Some URL paths retain compatibility names. The project is independent of the vendors referenced and has no affiliation, endorsement or connection to their services. The benchmark measures reconciliation tasks, not vendor certification or accounting compliance.

The repository includes the simulated apps, fixtures and evaluator. To explore [Dutifly](https://www.dutifly.com/en), see [how it works](https://www.dutifly.com/en/how-it-works), [Execution Replay](https://www.dutifly.com/en/docs/execution-replay), [accounts payable reconciliation](https://www.dutifly.com/en/scenarios/accounting-ap-reconciliation), [e-commerce claims and 3PL audits](https://www.dutifly.com/en/scenarios/ecommerce-claims-3pl-audit) and [free local checkers](https://www.dutifly.com/tools).

Released under the [MIT License](LICENSE). The window manager adapts components from Martin-R-D's WebOS. See the [upstream notice and license](web/desktop/webos/NOTICE.txt). Dependencies retain their respective licenses.
