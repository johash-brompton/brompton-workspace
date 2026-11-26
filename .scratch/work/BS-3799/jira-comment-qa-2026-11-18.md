# BS-3799: QA replies (2026-11-18)

Verified against `brompton-vsf` `origin/dev` @ `61bc4263` (BS-3799 merged by vsf #1816 / `f7091394`).
Randem Retail was not called live. Field availability below is from the TypeScript record type, not a live payload.

---

## 1. Copy-ready Jira comment for BS-3799 (paste as Johash; Agents never post to Jira)

```markdown
@David Tidy @Udana Rathnayaka — note on scenario 5 ("No participating stores within 300 miles")

This AC is delivered by BS-3803, not BS-3799, so it can't be QA'd on this ticket.

How the work is split:
- BS-3799 (this ticket, merged in vsf #1816) adds the rule that decides which stores are allowed on the test ride request form: `getParticipatingTestRideStores` keeps a store only when its Test ride flag and its "show email on brompton.com" flag are both true. If no store within the 300-mile search passes that rule, the list comes back empty. That empty list is what tells the page "no participating stores".
- BS-3803 calls this rule on the request page and, when the list is empty, shows the message to the customer.
- BS-3812 supplies the message text as a Bloomreach config field (`notAvailableMessage`): "No stores offer test rides within 300 miles of your entered location, please try an alternative location or contact your local Brompton dealer for assistance".

Nothing on BS-3799 is visible on its own: no page calls the helper yet. Please test scenario 5 end to end on BS-3803 once it lands; BS-3799 can pass QA on its remaining scenarios (1 and 2) without it.
```

---

## 2. Teams reply to Udana (5:07 PM messages)

```text
Hi bro, checked both on dev:

AC2 – yes, every field is on the Randem store record the form uses:
• Name → storeName
• Street address → street
• City / postcode → city, zipCode
• Latitude / longitude → latitude, longitude
• Phone number → phone
• Email address → emailAddress
• Store type → storeType (a number in Randem). The label customers see (Brompton Junction, Gold Retailer, Retailer…) comes from the Level__c attribute on the same record.
These come from the type definition; I haven't pulled a live Randem response, so if a store has an empty phone/email that's Salesforce data, not code.

AC1 – yes, covered, with one difference from the AC wording: a store is kept only if Test ride = true AND the "show email on brompton.com" flag = true. That's the same rule as the existing Book a Test Ride button, and it's what the Technical Analysis agreed. So a store with Test ride on but that email flag off won't appear, and that's expected, not a bug.
For "on page load": BS-3799 only adds the rule that builds the list. Nothing on dev calls it yet. The test ride form that loads the list on page load comes with BS-3801/BS-3803, so the page-load check happens there.
```
