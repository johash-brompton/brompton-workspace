# BS-3811 grill log

## Pending (no developer present)

### P1 — Are the PDP links the Bloomreach Engage weblayer elements? (raised 2026-12-07 by /sync-ticket, from BS-3812#C2 of 3 Dec 2026)

BS-3812's contract C2 now says sheet v1.9 rows 2 to 4 put the call-to-action labels and bar copy in a Bloomreach Engage weblayer ("initial popup"), with no wording yet, and leaves each consumer to settle which of its elements that is.

- Acceptance criteria (the requirement): a "Test ride a Brompton" link under Add to cart and in the sticky banner, opening `/find-a-store/test-ride?model=`.
- Prototype/sheet (indicative): a weblayer carries the labels.
- Recommended answer: the criteria win. The two PDP links stay code text and plain `BrLink` navigation. The weblayer is the form's initial popup on BS-3801, not a PDP element, so nothing changes here.
- Settled: nothing. Documents keep the criteria as the requirement.
