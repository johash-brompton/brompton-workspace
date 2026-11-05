# BS-3805 Teach-Me: Send test ride request email to the store

> 🎯 Model Fit: Tier Standard | Operating Mode: Scout (Read-Only Product Code)

Verified Codebase: `brompton-vsf` `origin/dev` @ `81ca1423`, local `HEAD` @ `81ca1423` (fetched 5 Nov 2026). The brief was verified at `0a068e28`. No commit since then touches `integrations/src/testRide/` or `integrations/src/service/`, and the snippets below were re-read with `git show origin/dev:<path>`.

Read `.scratch/work/BS-3804/teach-me.md` first. Its Layer 0 shows how BS-3803, BS-3804, and this story connect.

---

## Layer 1: The 60-Second Big Picture

When a customer sends a valid request from the new page, the shop they chose gets an email at the address on its Randem Retail record (the dealer directory the site searches). The email names the customer, gives their email and phone, lists the models they are interested in or says "Any model", names the shop, and says when the request was submitted. If the same person sends twice, the shop gets two emails; there is no duplicate check in phase 1.

Most of this already exists. Bloomreach Engage (the campaign email and customer profile system) already sends "Try Brompton Test Ride Dealer Email" for the store-page overlay. This story adds the submission time, fixes two ordering and error-handling problems in that send, and lets the follow-up profile update accept a request with no preferred slot. The one piece outside the website is the Engage template, which an Engage editor has to change so it prints the new time.

The Jira text that was removed matters as much as what stayed. David Tidy struck the blind copy to a central Brompton mailbox and removed the reply-to scenario on 9 Oct 2026. The story text says the address comes "from Salesforce", but the code reads it from the Randem record, and that is what we send to.

---

## Layer 2: Data Flow

```mermaid
sequenceDiagram
    participant F as Page (BS-3804)
    participant M as sendBookTestRideEmail
    participant K as Enquiry counter (testride Lambda)
    participant E as Bloomreach Engage

    F->>M: params (slot may be empty)
    Note over M: TODAY: counter first, then Joi
    Note over M: PLAN: Joi first, 400 with no number used
    M->>K: POST test-ride/enquiry
    K-->>M: next number
    M->>E: campaign + emailParams (+ submitted_at)
    E-->>M: is_valid true/false
    Note over M: TODAY: always returns success
    Note over M: PLAN: returns the failure, status 500
    M-->>F: { is_valid, data.enquiryId }
```

---

## Layer 3: Guided Code Walkthrough

### Codebase Reality

The send takes an enquiry number before it checks the request, so a rejected body burns a number:

```61:70:integrations/src/testRide/testRideService.ts
  async sendBookTestRideEmail(context, params: BookTestRideEmailParams) {
    try{
      // Get unique enquiry ID from key-value store
      const enquiryId = await this.getNextEnquiryId(context);

      if(!this.validateBookTestRideEmailParams(params)) {
        console.error('TestRideService/sendBookTestRideEmail: Failed due to invalid input.');
        context.res.statusCode = 400;
        return { status: 400, is_valid: false };
      }
```

It then calls the Engage helper and ignores what comes back:

```72:95:integrations/src/testRide/testRideService.ts
      await triggerTransactionalEmail(context, {
        campaignName: 'Try Brompton Test Ride Dealer Email',
        ...
          bike_type: params.bikeType,
          test_ride_date: params.testRideDate,
          test_ride_time: params.testRideTime
        },
        recepientEmail: params.storeEmail
      });

      return { status: 200, data: { enquiryId }, is_valid: true };
```

That matters because the helper never throws. When Engage rejects the send it sets the response status to 500 and returns a failure object:

```47:51:integrations/src/service/bloomreachEngagementService.ts
  } catch (error) {
    console.error('BloomreachEngagementService/triggerTransactionalEmail failed:', error);
    context.res.statusCode = 500;
    return { status: 500, is_valid: false };
  }
```

So today a failed email returns `is_valid: true` in the body while the HTTP status is 500. The page would think it succeeded and go on to the confirmation. No live send was made during refinement, so how the browser client reads that mixed signal is unverified.

There is no submission time in the email. The only clock in the file is in the profile event, which already uses `dayjs.utc()` at line 111. The event check also requires a non-empty slot at lines 281 and 282, which the new page cannot provide.

There is no unit test for this service today, and `StoreFinderBTRF.spec.ts` does not call the overlay's submit handler.

### Recommendation (provisional until implemented): the plan

1. **Check first.** Move `validateBookTestRideEmailParams` above `getNextEnquiryId`. An invalid body returns 400 and uses no number.
2. **Add `submitted_at`.** Put `dayjs.utc().toISOString()` into `emailParams`. The server stamps it because the page passes no clock, and `BookTestRideEmailParams` gets no new field.
3. **Return the real result.** If `triggerTransactionalEmail` returns `is_valid: false`, return that, leaving status 500. The overlay already checks `is_valid` before writing the profile, so it now skips the profile write on a failed email, which is the correct behaviour.
4. **Relax the event check.** Lines 281 and 282 become `Joi.string().allow('').optional()`, so a no-slot request can update the profile. The overlay still sends a slot.
5. **Engage template (outside the repo).** An Engage editor prints `submitted_at` on the dealer template and shows the date and time lines only when they are non-empty. The website change can merge first; the shop sees the time once the template is published.
6. **Tests.** A new `integrations/test/testRide/testRideService.spec.ts` covers: one valid "Any model" send with `submitted_at` as ISO-8601 UTC, `A Line, C Line` passed as `bike_type`, an invalid `storeEmail` returning 400 without calling the counter, a rejected campaign returning `is_valid` false with status 500, two sends from the same customer sending twice, and an empty-slot event passing. A Postman request for a non-production URL goes in `.scratch/work/BS-3805/`.

Kept as-is: the campaign name, `enquiry_id`, the customer block, the `recepientEmail` spelling (it is misspelt in the shared type, so do not "fix" it here), no blind copy, no reply-to, and `TEST_RIDE_EMAIL_TEMPLATE_ID` read only on the server.

---

## Layer 4: How to Defend This in Refinement

### What to say in the meeting

- The shop email is already live for the store-page overlay. We keep the same campaign and template so both routes produce one kind of email, and we add a submission time stamped on the server.
- We fix two existing faults in that shared send because the new page depends on them: an invalid request burns an enquiry number, and a failed email is reported as success. Both fixes also make the overlay more honest, and neither changes its successful path.
- Product has nothing to decide. The one external dependency is an Engage template edit, which must be done before release but does not block merging.

### Invariants protected

- The shop address stays the Randem `emailAddress`. No Salesforce read is added.
- No blind copy, no reply-to, no request database, no dedupe key. The enquiry number stays a simple counter.
- The overlay keeps sending its preferred slot and one bike label.
- No analytics event is added.

### Q&A prep

1. **"The story says the email comes from Salesforce. Are we reading Salesforce?"** No. The page already holds the shop's Randem record, which carries `emailAddress`. The website's Salesforce client only logs in and fetches help articles.
2. **"Why not write the submission time into the date field?"** The overlay fills that field with the slot the customer picked. Reusing it would mix two meanings in one template line.
3. **"Does returning a failure change anything for the overlay?"** Its success path is the same. On a rejected email it now stops before writing the profile, which it already intends to do, because it checks `is_valid`.
4. **"What about ordering with BS-3804?"** BS-3804 calls the profile update with an empty slot, but lines 281 and 282 are relaxed here, in BS-3805. See the gap in the BS-3804 note: either move that change into BS-3804 or release the two together.
