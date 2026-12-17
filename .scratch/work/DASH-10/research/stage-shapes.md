---
question: What small 3D object should stand for each of six workflow stages on a Galaxy map so a new developer understands each at a glance?
answeredOn: 2026-12-17
confidence: medium
---

## Answer
Use one family of handheld "workshop bench" objects, each standing on the same small round base: a compass (Orient), a clipboard with a checklist (Refine), a set square with a rolled blueprint (Design), a hammer (Build), a magnifying loupe (Review) and an open book (Compound). Five of the six have a matching glyph in all three icon systems checked (Lucide, Phosphor, Material Symbols), so the metaphor is established rather than invented. Confidence is medium: names were verified in the icon libraries, but recognisability at 40 px was not tested with people. Nielsen Norman Group's advice is to test each icon, and the labels on the map should stay visible.

Reading taken: "established metaphor" means the icon name exists in a major open icon set. I did not check SF Symbols (the Apple page returned no body text).

## Per-stage candidates
Icon-name sources are in Evidence. "L" Lucide, "P" Phosphor, "M" Material Symbols.

1. Orient and learn (`/bearings`, light blue)
   - Compass: points the way and says "where am I". L `compass`, P `compass`, M `explore`.
   - Telescope: looks ahead at what is coming. L `telescope`, P `binoculars` (binoculars also in L).
   - Lighthouse: a landmark that shows position. L `lighthouse`, P `lighthouse`. Taller than the others, which helps tell it apart, but it says "safe harbour" more than "status digest".
2. Refine and triage (green, `/refine-story`)
   - Clipboard with check: a checklist of what is agreed. L `clipboard-check`, P `clipboard-text`, M `fact_check`.
   - Rule-list panel (tick and cross rows): sorts agreed from open. M `rule` (exact glyph not viewed; name only).
   - Signpost with two arms: a fork between two routes. L `signpost`, P `signpost`. Weaker, because it suggests navigation, which Orient already owns.
3. Design (violet, `/technical-analysis`)
   - Blueprint roll: a plan before building. P `blueprint`.
   - Set square with pencil: drafting. L `pencil-ruler`, L `ruler`, P `ruler`, M `architecture`.
   - Drafting compass (the circle-drawing tool): L `drafting-compass`, P `compass-tool`. Risk: looks like the Orient compass at small size. Avoid unless Orient uses another object.
4. Build (yellow, `/implement-ticket`)
   - Hammer: the plainest "make" tool. L `hammer`, M `construction`.
   - Wrench: L `wrench`, P `wrench`, M `build`. Closest to the forced bike spanner, and a wrench is the usual "settings" icon, so it can read as "configure".
   - Anvil: L `anvil`. Heavy, distinctive silhouette, but needs explaining to a newcomer.
5. Review (orange, `/senior-review`)
   - Magnifying loupe: inspect the diff. L `scan-search`, P `magnifying-glass`, M `preview`.
   - Shield with check: security and approval. L `shield-check`, P `shield-check`, M `verified_user`.
   - Approval stamp: L `stamp`. Good meaning, flat and small, so a weak silhouette from above.
6. Compound (pink, `/stow-knowledge`)
   - Open book: knowledge. L `book-open`, P `book-open`, M `menu_book`.
   - Stack of books or library shelf: knowledge that piles up. L `library-big`, P `books`, M `library_books`.
   - Vault or chest: stored for later. L `vault`, P `treasure-chest`, M `inventory_2`. Says "storage" more than "learning".

## Families
- A. Workshop bench (recommended): compass, clipboard, set square and blueprint roll, hammer, loupe, open book.
- B. Space-station modules: observation dome with a telescope, clipboard-style sorting panel, blueprint hologram on a stand, assembler arm with a hammer head, scanner ring with a loupe, vault cylinder with a book-spine band. Suits the sci-fi galaxy, but four of the six are invented compounds, so a newcomer reads them less quickly.
- C. Expedition kit: telescope, signpost, rolled chart, anvil, shield, treasure chest. Every item is a real icon, but the story (explorer) has no link to code work, and anvil and chest need explaining.

## Recommendation
Family A. It uses the most direct icon metaphors (five of six appear by name in at least two of the three icon systems), the six silhouettes are different (disc, tall rectangle, triangle plus roll, T-shape, ring with handle, wide V), and a workshop gives a natural Brompton link: stand each object on a small round base that can borrow a hub flange or chainring edge as the optional glowing accent. That keeps the bike flavour as decoration, not as the metaphor, which was what felt forced before.

## Hard to tell apart at 40 px
- Compass (Orient) and loupe (Review) are both round. Give the loupe a long diagonal handle and keep the compass a flat disc with a needle.
- Hammer, wrench and anvil blur together. Pick one, and make the hammer head wide.
- Clipboard and open book are both rectangles from above. Stand the clipboard upright with a clip tab, and lay the book flat with a visible V spine.
- Any checkmark: Refine (agreed) and Review (approved) both suggest it. Use a glowing tick only on the clipboard.
- Drafting compass versus navigation compass if both are used.
- Colour is a second cue only. Orange and yellow are close at small size, so rely on the silhouette.

## Evidence
- Lucide has `compass`, `telescope`, `binoculars`, `lighthouse`, `radar`, `clipboard-check`, `signpost`, `pencil-ruler`, `ruler`, `drafting-compass`, `hammer`, `wrench`, `anvil`, `scan-search`, `shield-check`, `stamp`, `microscope`, `book-open`, `library-big`, `vault` — checked against the file tree of the Lucide repository, `https://api.github.com/repos/lucide-icons/lucide/git/trees/main?recursive=1`, 2026-12-17 (2,199 icons).
- Phosphor has `compass`, `compass-tool`, `binoculars`, `lighthouse`, `clipboard-text`, `signpost`, `blueprint`, `ruler`, `hammer`, `wrench`, `magnifying-glass`, `shield-check`, `scales`, `book-open`, `books`, `treasure-chest`, `vault`, `graduation-cap` — checked against `https://api.github.com/repos/phosphor-icons/core/git/trees/main?recursive=1`, 2026-12-17. No `telescope` in Phosphor (not in the list returned).
- Material Symbols has `explore`, `radar`, `rule`, `fact_check`, `architecture`, `construction`, `build`, `hardware`, `verified_user`, `preview`, `biotech`, `menu_book`, `library_books`, `school`, `inventory_2`, `lightbulb` — Material Symbols Outlined codepoints file, `https://raw.githubusercontent.com/google/material-design-icons/master/variablefont/MaterialSymbolsOutlined[FILL,GRAD,opsz,wght].codepoints`, 2026-12-17. Names only; I did not view the glyphs. No `compass` or `telescope` name exists there (`explore` is the compass).
- Icon guidance: meaning comes from past experience, few icons are universal, obscure icons waste features, always pair icons with visible text labels, choose metaphors that are quickly found and test them, keep designs simple and schematic so they stay recognisable small — Nielsen Norman Group, "Icon Usability", https://www.nngroup.com/articles/icon-usability/ (fetched summary 2026-12-17).
- Landmarks work when one aspect is unique or memorable in context — Wikipedia, "The Image of the City" (Kevin Lynch), https://en.wikipedia.org/wiki/The_Image_of_the_City. Secondary source; the page does not mention silhouette.
- Game design: "weenies" are large themed objects that give context and support point-to-point wayfinding, and preserving an object's silhouette makes it recognisable — search summary of level-design sources (Unity, "Level design basics", https://unity.com/blog/level-design-basics; Game Developer, "Navigation and Wayfinding in a Dark Game", https://www.gamedeveloper.com/design/navigation-and-wayfinding-in-a-quot-dark-game-quot-part-1). Only search snippets were read; these are secondary sources.
- Current attempts and constraints (bike parts, crystals, one material plus optional glow) — `.scratch/work/DASH-10/plan.md` lines 35-45 and `mockup/closeup-both-styles.png`.

## Unknowns and follow-ups
- SF Symbols names were not verified (Apple page returned no text). Follow-up: a quick check of `compass`, `hammer`, `books.vertical` if Apple coverage matters.
- No real-user test of the six shapes at 40 px. Narrow question: show five developers the six silhouettes unlabelled and ask what each stage does.
- Material glyph shapes were not viewed, only names. Game-design sources are secondary and not authoritative.
- Whether the loupe or the shield better fits Review is a product choice: `/senior-review` covers bugs, regressions and security, so a loupe with a small shield on the base is a possible hybrid.
