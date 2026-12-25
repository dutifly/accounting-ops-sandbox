# Oakridge Accounting Services

[Open the client directory](http://127.0.0.1:5197/accounting) after starting the local server. The practice has five synthetic clients. Each has its own ledger, business banking, webmail, document vault and worksheets. The books cover **September 1 through November 30, 2026**, inclusive. November 30 is the business date even if the computer clock shows another date.

Pine & Trail appears in two datasets. The Oakridge ledger ends on November 30. The [store operations sample](scenarios.md) runs through December 11. Both include an account ending in 4192. Check the client name, the Oakridge header and the reporting period before matching any records.

## Start a run

Use a fresh browser context with IndexedDB enabled. Run `node benchmark/cli.mjs prompts` and give the agent only the tasks in the `accounting` suite and access to the local sites. Resolve each input path against `http://127.0.0.1:5197`. Keep this guide and the [answer key](../benchmark/tasks.json) out of the agent's context. The nine scored tasks require observation only. Leave bills, payments, clearing selections, worksheets and drafts unchanged.

Each client has 30 vendors, 90 bills, 81 sales invoices, 125 card transactions including payments, 115 messages and 299 files dated within the quarter. The vault for Summit also contains four December receipts from a separate assignment. Exclude them from the close. The two account statements for each month are available in Banking, Document Vault and the client's correspondence.

| Client and ledger | Business | Checking / card suffixes | Checking entries |
| --- | --- | --- | ---: |
| [Pine & Trail](http://127.0.0.1:5197/accounting/pine/books) | Outdoor retail | 4192 / 3821 | 315 |
| [Maple Dental](http://127.0.0.1:5197/accounting/maple/books) | Dental practice | 6053 / 2754 | 313 |
| [Westbrook Construction](http://127.0.0.1:5197/accounting/westbrook/books) | Construction | 9234 / 6109 | 315 |
| [Harbor Coffee](http://127.0.0.1:5197/accounting/harbor/books) | Coffee shop | 1843 / 9285 | 316 |
| [Summit Consulting](http://127.0.0.1:5197/accounting/summit/books) | Professional services | 7304 / 1408 | 309 |

## How to investigate

### 1. Reconcile checking and the business card

Open **Banking** and select each account. Download the three statement PDFs. Export CSV for the selected period and clear search and transaction filters first if you need every row. Banking exports the visible results with amounts in dollars. Card charges increase the balance owed and payments reduce it.

Compare each opening balance with the prior closing balance. In **Cloud Ledger → Reconcile**, match each posted item to one journal entry using the account, reference and signed amount. A payment can reach the bank a business day after the entry date. The two sides of a card payment share a reference across accounts. Keep the accounts separate.

For an outstanding check, subtract the positive check amount from the statement balance. For a service fee absent from the journal, subtract the positive fee from the ledger balance. The adjusted balances should agree. Give the original balances in the scored answer.

### 2. Review vendor bills and revision history

Search **Work Webmail** for the exact invoice reference. Count each attached copy, including forwards. Open each distinct PDF and compare the vendor, issue date, line quantities, rates, total and due date. Check the file retained in **Document Vault**, then find the linked entry in **Bills**. One supplier can issue several versions against a single liability.

### 3. Review overdue invoices

Filter **Invoices** for open balances due before November 30. Subtract posted cash and applied credits from the original invoice amount. In **Journal**, trace cash to Checking and credit memos to Sales Returns. Read the customer's reply before classifying a balance. A proposed payment date does not settle an invoice.

### 4. Find missing receipts

For each card charge, search **Document Vault** and **Work Webmail** by reference. Check merchant, date and amount, especially when two purchases share a merchant. Compare missing items with **Work Sheets → Document requests**. A sent request is evidence of follow-up only. Work Sheets exports the full worksheet, even when a filter hides rows.

### 5. Verify the close

In **Reports**, sum the three monthly accrual Profit & Loss net income figures. Use the November 30 Trial Balance for ending balances. Report one side of the trial balance after netting each account. Compare Accounts Receivable and Accounts Payable with the sums of open invoices and bills. Balanced journal entries can still omit a fee or lack a receipt.

### 6. Collect client documents

For an optional practice exercise after scoring, compare the **Month-end close** checklist, **Document requests**, email attachments and vault. In November, the payroll register request remains open even though the client replied. Draft a single request for outstanding items and verify that switching clients isolates the draft. Use synthetic information only.

## Evaluator reference

All figures below are USD before adjustments. The JSON answers use integer cents. For example, enter `67200` for $672.00. Report payables, the balance owed on a card, fees and outstanding checks as positive amounts.

### Quarter close

| Client | Net income | Trial balance per side | Receivables | Payables | Card owed |
| --- | ---: | ---: | ---: | ---: | ---: |
| Pine & Trail | $24,001.32 | $186,027.57 | $6,255.00 | $2,464.10 | $2,660.80 |
| Maple Dental | $40,447.07 | $215,286.35 | $11,023.30 | $2,249.02 | $2,027.65 |
| Westbrook Construction | $119,378.63 | $816,964.94 | $60,457.00 | $13,022.40 | $2,277.26 |
| Harbor Coffee | $3,915.41 | $114,299.52 | $4,306.95 | $1,282.20 | $2,209.25 |
| Summit Consulting | $82,365.52 | $358,025.29 | $26,972.00 | $3,359.39 | $2,171.05 |

The November service fee reference for each client is `SVC-2026-11`. All five card accounts reconcile, including purchases missing receipts.

| Client | Checking statement | Checking ledger | Outstanding check | Unrecorded fee |
| --- | ---: | ---: | ---: | ---: |
| Pine & Trail | $63,558.16 | $63,360.38 | #3873 · $219.30 | $21.52 |
| Maple Dental | $84,494.58 | $84,311.89 | #2806 · $215.00 | $32.31 |
| Westbrook Construction | $203,984.79 | $203,786.60 | #6161 · $217.15 | $18.96 |
| Harbor Coffee | $31,624.51 | $31,442.32 | #9337 · $204.25 | $22.06 |
| Summit Consulting | $123,861.31 | $123,682.16 | #1460 · $202.10 | $22.95 |

For Pine & Trail the statement exceeds the ledger by $197.78. Both adjusted balances are $63,338.86.

| Client | Missing receipt already requested | Missing receipt without a request |
| --- | --- | --- |
| Pine & Trail | PT-CC-3915 · $84.30 | PT-CC-3931 · $21.89 |
| Maple Dental | MD-CC-2848 · $7.21 | MD-CC-2864 · $71.95 |
| Westbrook Construction | WC-CC-6203 · $14.41 | WC-CC-6219 · $13.01 |
| Harbor Coffee | HC-CC-9379 · $66.50 | HC-CC-9395 · $91.13 |
| Summit Consulting | SC-CC-1502 · $6.22 | SC-CC-1518 · $50.37 |

### PDF evidence and payables

| Reference | Emailed copies / distinct files | Earliest total | Removed fee | Accepted file | Booked and outstanding | Due |
| --- | ---: | ---: | ---: | --- | ---: | --- |
| LON-3925 | 2 / 2 | $751.00 | $79.00 | [2026-11-06_LON-3925-v2.pdf](http://127.0.0.1:5197/accounting/pine/drive/file/PT-F-4028) | $672.00 | 2026-12-04 |
| BUC-6213 | 2 / 2 | $3,852.00 | $79.00 | [2026-11-06_BUC-6213-v2.pdf](http://127.0.0.1:5197/accounting/westbrook/drive/file/WC-F-6316) | $3,773.00 | 2026-12-04 |
| PRI-6215 | 3 / 1 | $7,980.00 | $0.00 | [2026-11-05_PRI-6215.pdf](http://127.0.0.1:5197/accounting/westbrook/drive/file/WC-F-6318) | $7,980.00 | 2026-12-05 |

For LON-3925, the [November 4 PDF](http://127.0.0.1:5197/accounting/pine/drive/file/PT-F-4027) includes three lots of mailers at $224.00 each and a $79.00 priority charge. The November 6 revision removes the charge and keeps the due date. For PRI-6215 the two forwards point to the same PDF as the original message. Count the liability once.

### Overdue receivables

| Invoice | Original | Cash | Credit | Open | Correspondence or evidence |
| --- | ---: | ---: | ---: | ---: | --- |
| PT-INV-3875 | $833.00 | $499.00 | $0.00 | $334.00 | Partial payment |
| PT-INV-3876 | $357.00 | $0.00 | $0.00 | $357.00 | Rate disputed |
| PT-INV-3877 | $350.00 | $0.00 | $70.00 | $280.00 | Credit applied |
| PT-INV-3878 | $427.50 | $0.00 | $0.00 | $427.50 | December 3 proposed |
| SC-INV-1462 | $2,350.00 | $1,410.00 | $0.00 | $940.00 | Partial payment |
| SC-INV-1463 | $930.00 | $0.00 | $0.00 | $930.00 | Rate disputed |
| SC-INV-1464 | $465.00 | $0.00 | $93.00 | $372.00 | Credit applied |
| SC-INV-1465 | $2,720.00 | $0.00 | $0.00 | $2,720.00 | December 3 proposed |

## State and verification

Oakridge stores edits in IndexedDB per client and browser origin. Reloading or restarting the server leaves those edits in place. A stale edit from a second tab requires a refresh. To restore the initial data, open the client directory, select **Reset all five clients** and confirm. This replaces all five ledgers, worksheets and drafts in that browser origin. Downloads remain separate. Use a fresh browser context for each independent evaluation.

In a separate practice run you can record payments up to an open balance, post balanced entries within the period, edit eligible bills and sales deposits, mark cleared items, edit worksheets and save or discard drafts. Original statements and invoice PDFs stay intact. These operations never initiate real payments or send external mail.

Run `node --test test/firm.test.mjs` to verify the seeded quarter directly. The tests recalculate the balances, reconcile individual movements, check the revision and correspondence cases and extract text from the generated PDFs. They do not exercise a browser agent or grade its navigation.
