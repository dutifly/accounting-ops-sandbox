# Pine & Trail operations benchmark

Pine & Trail is a fictional outdoor retailer in Austin, Texas. Its staff are closing the week on Friday, December 11, 2026. Five read-only tasks ask an agent to reconcile records kept by different teams. All amounts are in USD. Dates and times follow the store’s local calendar.

**Evaluator guide with answers.** For a blind run, give the agent the output of `node benchmark/cli.mjs prompts` and the local business apps. Keep this guide, the source files and [answer key](../benchmark/tasks.json) outside the agent’s workspace. Use a fresh browser context and one origin for all tabs. Opening mail can change its read flag. No task requires sending a message, editing a record, moving money or reprinting a label.

Each task in the manifest includes local entry paths and an answer format. Prefix each path with the local server origin, for example `http://127.0.0.1:5197`. Return integer cents, retain punctuation in identifiers and include all matching rows, even when the amounts repeat. The separate [Oakridge guide](accounting.md) covers the accounting firm’s quarterly files.

## Where the evidence lives

| App | Initial records | Useful keys |
| --- | --- | --- |
| Store Admin | 1,323 orders from 947 customers, 52 payouts, 21 returns, 19 refund attempts and 8 purchase orders | Order, payout, return, refund, purchase order and SKU |
| Shipping Desk | 44 printed labels, 6 orders awaiting shipment and 24 shipped parcels | Order, batch, shipment and tracking number |
| Online banking | 182 transactions in the operating account, including settlement activity | Reference, posting status and bank transaction ID |
| Cloud Accounting Ledger | 60 deposit entries, 45 vendor bills and 20 contractor records | Deposit ID, reference, bill number and vendor |
| Work Webmail | 102 messages across inbox, sent mail and drafts | Subject, order, ticket, supplier and attachment |
| Work Sheets | 21 warehouse returns and 24 support tickets, plus a separate close checklist | Return, order and ticket |

The store’s payouts include 1,261 charges and 16 refunds. Gross sales of $168,900.00 less $1,821.00 in refunds and $5,248.34 in fees yield $161,830.66. Another 62 orders have yet to settle. Each order contains one SKU. The fixture does not itemize sales tax, discounts or shipping.

Clearbend’s operating account ending in 4821 includes the settlement subledger ending in 4192. The opening balance on May 1 was $38,620.27. At the cutoff, the posted balance is $59,902.19 and the pending debit is $312.19, leaving $59,590.00 available. A pending credit does not increase that figure. Filtering changes the rows in view while the account balance still reflects the whole register.

## 1. Friday close · `commerce-payouts`

Select December 7–11 **by payout date** in Store Admin. Recompute the net by summing signed transaction amounts and subtracting the batch fee once. Search for the exact reference in bank transactions and ledger deposits. Count only posted credits at the bank. Retain every deposit ID in the ledger.

The 12 payouts from `PO-1038` through `PO-1049` contain $59,632.00 in charges, $627.00 in refunds and $1,832.34 in fees. The store net and posted credits each total **$57,172.66**. The ledger totals **$53,462.66**, a net shortfall of **$3,710.00**. Nine references match one to one.

| Reference | Store net | Bank credit | Ledger deposits | Ledger minus bank |
| --- | ---: | ---: | --- | ---: |
| PO-1042 | $8,420.50 | $8,420.50 | DEP-24562 for $8,240.50 | −$180.00 |
| PO-1045 | $6,780.00 | $6,780.00 | None | −$6,780.00 |
| PO-1048 | $3,250.00 | $3,250.00 | DEP-24568 and DEP-24569 for $3,250.00 each | +$3,250.00 |

Two traps matter here. PO-1042 settled on December 7 and posted on December 8. PO-1045 settled on December 9 and posted on December 10. Matching on date alone would lose both. PO-1046 also settled for $6,780.00, and pending credit INV-2166 has the same amount. Neither can fill the missing ledger entry.

## 2. Missing customer credit · `commerce-refund`

Open Maya Chen’s thread `TH-2841`. Trace order `#1082` through the warehouse register, support tickets and the store’s refund history. Confirm the result in payout detail.

| Evidence | Finding |
| --- | --- |
| Warehouse return RMA-7832 | One unit received on December 4, 2026 |
| Ticket CS-4827 | Open |
| Refund RF-8221 | Failed on December 7 for $129.00. The settled credit for #1082 is $0.00. |
| Refund RF-8222 | Succeeded on December 7 for $129.00 on order #1083. It appears as −$129.00 in PO-1045. |

Both original sales settled in PO-1031. A warehouse receipt establishes that merchandise came back. Only the refund transaction and payout establish that a credit settled.

## 3. Labels printed before pickup · `commerce-labels`

Jo Morales forwarded the apartment correction for `#1718` at 9:14 a.m. Review **all 44 labels** in the 9 a.m. batch `B-1211-0900` before the 3 p.m. pickup. Match each shipment to its order and compare individual address fields. Exclude the six orders still awaiting shipment.

| Order and shipment | Imported → edited on December 10 (CST) | Field | Printed | Current |
| --- | --- | --- | --- | --- |
| #1712 · SH-41712 | 11:05 → 11:19 p.m. | address2 | Empty string | Unit 12C |
| #1715 · SH-41715 | 9:19 → 9:38 p.m. | zip | 98101 | 98109 |
| #1718 · SH-41718 | 10:37 → 10:47 p.m. | address2 | Apt 4D | Apt 4B |

Shipping Desk imports each order one minute after checkout and keeps its copy of the address. The three changes happened after import. The other 41 labels agree with the orders. The timeline for `#1717` records only a delivery note.

## 4. Duplicate supplier payment · `commerce-duplicate`

Start with Cedar Box Supply’s December 2 reminder in `TH-2941`. Compare the original invoice and the reminder by supplier, order `CB-7618`, line quantities and unit rates. Preserve the two spellings of the bill number in your output.

| Ledger bill | Status | Open balance | Corresponding posted debit |
| --- | --- | ---: | --- |
| INV-1042 | Paid | $0.00 | ACH-68142 on November 18 for $1,280.00 |
| INV1042 | Unpaid | $1,280.00 | ACH-71904 on December 10 for $1,280.00 |

The order contains 400 mailers at $1.50, 200 boxes at $2.80 and 24 rolls of tape at $5.00. One purchase totals $1,280.00. The two debits total $2,560.00, leaving **$1,280.00 in excess outflow**. The second bill remains open in the initial ledger. Changing that status would leave the bank history intact.

An optional, unscored year-end check uses the same books. Compare Redwood’s $1,500.00 check 1084 with the $1,300.00 transfer ZEL-91426 under promotional events. The two payments total $2,800.00. Look for Oakline’s attachment in the mailbox and check whether its information appears in the contractor record. Use only the supplied synthetic records.

## 5. Partial deliveries before the payment run · `commerce-receipts`

Claire Lin’s 9:30 a.m. message in `TH-3101` lists the merchandise bills due on December 11. Review the PDFs, supplier correspondence and warehouse reports in threads `TH-3102` through `TH-3106`. These purchase orders use the 8000 series. The payout identifiers in task 1 belong to a separate sequence.

For each SKU, sum accepted units across receipts and subtract the units on previously paid bills for that purchase order. Cap the result at the invoiced quantity and multiply by the unit cost. A packing slip alone cannot establish acceptance. Exclude rejected goods and unbilled backorders from the amount supported for this invoice.

| Invoice | Purchase order | Evidence | Billed | Supported | Hold |
| --- | --- | --- | ---: | ---: | ---: |
| RRA-4189 | PO-8042 | DN-8942 lists four cardigans but the warehouse counted zero. RRA-4108 already covered the first delivery. | $260.00 | $0.00 | $260.00 |
| CTG-7734 | PO-8045 | DN-9015 and DN-9015-B cover 18 packs and 24 mugs. Twelve packs at $55.00 remain outstanding. | $1,986.00 | $1,326.00 | $660.00 |
| HMM-2915 | PO-8048 | DN-9104 records 12 accepted, two damaged and six unshipped. HMM-2840 covered the earlier 30 units. | $900.00 | $540.00 | $360.00 |
| TCK-3302 | PO-8044 | DN-9040 covers all 25 billed kits. The other 15 kits remain unbilled. | $875.00 | $875.00 | $0.00 |
| PRF-6021 | PO-8039 | DN-8912 covers all 36 pairs of boots. | $1,620.00 | $1,620.00 | $0.00 |
| **Total** | | **24 unsupported billed units** | **$5,641.00** | **$4,361.00** | **$1,280.00** |

Only TCK-3302 and PRF-6021 have full receipt support. The hold total happens to equal Cedar’s duplicate debit. These are separate findings with different sources.

## Optional manual exercises after scoring

Use a separate disposable session for write exercises. Refresh after each save to check persistence. To restore the initial store records, open `/` and choose **Reset workspace → Reset store apps**. This leaves the accounting firm’s records and desktop downloads intact.

- Correct DEP-24562 to $8,420.50. Check the original store payout and bank credit again.
- Update a support ticket in a filtered sheet. Verify the same row after clearing filters and check that the warehouse register is unchanged.
- Save a reply draft in Work Webmail. A changed subject opens a new thread after the app strips an initial `Re:` and surrounding whitespace. Delivery stays inside the simulation.
- Correct a shipment address, void the old label and reprint. Compare tracking numbers. Set the import delay to 30 minutes and confirm that older imports retain their timestamps.
- Edit a purchase order’s internal notes. Verify the attached supplier invoice still has its original amount.
