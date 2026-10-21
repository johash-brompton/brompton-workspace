# BS-3800 shows a gap in how user stories are written

**To:** CTO  
**From:** Engineering  
**Date:** 15 October 2026  
**Ticket:** [BS-3800](https://brompton.atlassian.net/browse/BS-3800) — Store sorting: nearest first, remove Junction pinning (form and store finder)  
**Parent feature:** [BS-3798](https://brompton.atlassian.net/browse/BS-3798) — Online test ride, phase 1

This note is about the way the story was written. The ticket currently describes two different things for the customer to see, and both versions are still active. Engineering cannot build from a story in that state. The example is small. The writing habit behind it will keep producing the same block on later stories.

A Brompton Junction is a shop Brompton itself runs. Find a Store is the public shop list. The new test-ride form is a separate page that does not exist yet.

## What the story says, in the order it was saved

David Tidy edited this story on 9 October 2026. These lines are all still on the ticket.

| When | Where it sits | What it says | What the customer would see |
| :--- | :--- | :--- | :--- |
| Story title, still current | Title | Nearest first, and remove Junction pinning, on the form and on Find a Store. | On both lists, a closer independent shop appears above a Junction shop. |
| User story, still current | User story | Shops are ordered strictly by distance. | The closest shop is first. A Junction shop does not jump the queue. |
| 11:40:30 | Story note | The sentence was changed from "this changes current store finder behaviour" to "this should not change current store finder behaviour." | Find a Store stays as customers see it today. A Junction shop can stay above a closer shop. |
| 11:40:36 | Acceptance criteria | On Find a Store, shops are nearest first, and a Junction shop appears in its real distance position. | A closer independent shop appears above a Junction shop. |
| 16:34 | Parent feature description, saved again | Both the form and Find a Store are nearest first. Junction shops stay recognisable. | Same as the title, the user story, and the acceptance criteria. |

The note and the acceptance criteria were saved six seconds apart. The note was an intentional reversal: the words "this changes" were replaced with "this should not change." The acceptance criteria written immediately afterwards still require the change. Five hours later the parent feature was saved again and still requires the change. Nobody struck, replaced, or deleted the other version.

## Where the writing broke

The user story and the title describe one outcome: closest shop first, on the form and on Find a Store.

The note describes the opposite outcome for Find a Store, and it was left in the story as a note instead of becoming the story. A note that reverses the user story has to replace the user story, the title, and the acceptance criteria in the same edit. This note did not.

The parent feature was the chance to settle it. It was edited later the same day, after the reversal, and it repeats the user story. The feature description and the story note now disagree, and both are presented as current.

"Should not change current store finder behaviour" also never says what the customer keeps seeing. A reader has to already know today's list to understand the note. The user story, by contrast, is specific: strictly by distance. Those two styles of writing cannot sit in one story.

The form itself is consistent. Every version says the new test-ride form lists the closest participating shop first. The conflict is only the live Find a Store page, and it is entirely inside the wording.

## What this costs

Find a Store is live in all 11 markets. One reading reorders that page. The other reading leaves it alone. Both readings are still authorised by text on the ticket. The story cannot be accepted, estimated, or tested until product leaves one outcome in the story and removes the other.

## What needs to change on the product side

1. A story leaves refinement with one customer outcome. The title, the user story, the notes, and the acceptance criteria describe that same outcome.
2. When a sentence is reversed, the reversed sentence replaces the user story and the acceptance criteria. The old outcome is deleted or struck through in the same edit. A contradicting note is not a second requirement.
3. A later edit of the parent feature uses the same outcome as the child story. Saving the feature again is the moment to remove a line the story note has withdrawn.
4. A line that says "do not change current behaviour" names the behaviour the customer still sees, in the acceptance criteria, in the same words as the rest of the story.

BS-3800 is ready to build once the story contains one of those outcomes and the other has been removed from the title, the user story, the note, and the feature description.
