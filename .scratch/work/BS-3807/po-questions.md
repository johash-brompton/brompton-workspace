# `BS-3807` — Product Owner Questions (`po-questions.md`)

> **Dashboard Copy Block**: Copy **only** the fenced block below into Jira or Slack for the Product Owner. It contains zero internal variable names or file paths and includes only genuine Bucket B (Feasibility) and Bucket C (Contradiction) questions that could not be self-resolved via Rungs 1–6 of the Ponytail Ladder.

---

## Copy-Ready Block for Jira / Product Owner

````markdown
No product decision is open on BS-3807.
````

---

## Internal Engineering Evidence & Fallback Notes (Do Not Copy into Jira)

### Why Bucket A Items Were Filtered Out (Not Asked Above)

- **9 Dec 2026 acceptance criteria rewrite (David Tidy, 05:17 UTC) and his comment of 8 Dec 2026 (11:28 UTC)**: The criteria now ask for a modal that slides up after a valid send, says the store will be in touch soon, and has an X at the top right that closes it and returns the customer to the top of the test ride page. The copy is edited in the VSF config. The comment says the modal links to no store name and is the same on desktop and mobile. The store name and address, the models, the availability sentence, the What to expect list, the Call, Email, and Directions buttons, the return to the previous page, and the 80% height cap are no longer in the criteria, so the spec drops them. Kamil Stepien's "Asi to add TR" comment of 8 Dec 2026 asks for the Technical Analysis, which this sync rewrote.
- **Remembered "Test ride requested" state**: Still out. David struck Close and carry on on 22 Oct 2026 (comment 470168), and the sheet lives in this tab only.
- **Developer-owned choices, not Product questions**: The config field, the modal component, and the design image against the criteria are in `grill-log.md` P2 to P4, each with a recommended answer. None goes to Product.
- **Failed send and analytics**: The modal does not open unless the shop send succeeded ([`BS-3805`](https://brompton.atlassian.net/browse/BS-3805)). [`BS-3813`](https://brompton.atlassian.net/browse/BS-3813) owns the submission event, and close pushes none.

### Technical Mapping for Each Open Question

- **No open question.** See `agent-tech-spec.md` sections 3 and 4 for the build: one flag on `useUiState`, one `SfBottomModal` component mounted on the test ride page, and a scroll to the top on close.
