# `BS-4081` grill log

- **Ticket**: [BS-4081](https://brompton.atlassian.net/browse/BS-4081) (Task, no parent epic, no prototype). Drafted from local ticket `CLEANUP-1`.
- **Started**: 2026-11-18, by `/refine-story`
- **Verified Codebase**: `brompton-integrations` `origin/dev` @ `43eb1f1`, `origin/stage` @ `004e0e1`, `origin/main` @ `6564d40` (local `HEAD` @ `a09f3b2`, 4 behind). AWS figures from `CLEANUP-1/evidence.md` (read 12 Nov 2026), not re-read.

## Open decisions

| ID | Decision | Depends on | Owner |
| :--- | :--- | :--- | :--- |
| D1 | Who changes the AC: the developer edits the Jira AC from a copy-ready revised block, and DevOps approves the amended plan under AC1 | — | Developer |
| D2 | When the product-indexing deploy workflows are disabled (Step 1 or Step 3) | D1 | Developer |
| D3 | AC6 layer wording: all `IndexingNodeModulesLayer` versions, and only the `CommonLayer` version ARNs this stack uses at deletion | D1 | Developer |
| D4 | SQS event source mapping on `ProductUpdateFunction` during the 30 days | D1 | Developer |
| D5 | The six `/aws/lambda/product-indexing-*` log groups | D1 | Developer |
| D6 | Whether AC6 includes a `sam delete` of the dev `product-indexing` stack (layers only, unverified) | D1 | Developer |
| D7 | The repo-wide husky pre-commit hook that lives in `indexing/functions/product-update/.husky` | D1 | Developer |
| D8 | AC7 scope: `product_indexing_on_push.yaml`, `trivy.yaml` entries, `README.md:88-92`, DevOps applying the dashboard Terraform | D1 | Developer |
| D9 | AC4/AC5 alarm settings, alarm recipient and 30-day recorder | D1 | Developer |
| D10 | AC3 "UAT passed" and AC8 "in line" thresholds | D1 | Developer |
| D11 | The unidentified `/product-update` webhook on the production BigCommerce store | — | Developer |
| D12 | What happens to the `CLEANUP-1` folder now that BS-4081 exists | — | Developer |

## Settled decisions

## Routed to Product
