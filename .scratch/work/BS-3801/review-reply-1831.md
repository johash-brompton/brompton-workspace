Reply to the review comment on PR #1831, `composables/useBloomreachVsfConfig/index.ts` line 72 ("Are these checks necessary, since the other fields do not have them").

```markdown
The `whatToExpectItems` check wasn't needed, so I've removed it in #1830 (that's where this code lives).

I've kept the `!document.testRideFormConfig` check, because only the US test channel has this config so far. Without it, the other channels would throw an error.
```
