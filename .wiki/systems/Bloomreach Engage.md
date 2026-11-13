---
category: system
kind: external
repos:
  - brompton-vsf
verifiedCommit:
  - brompton-vsf@81ca1423
verifiedOn: 2026-11-06
status: current
aliases:
  - Exponea
---
%% wiki-concepts start: rebuilt by npm run wiki:concepts, write under ## Notes instead %%
# Bloomreach Engage

Customer profiles and campaign emails. The code still calls it Exponea in many places.

Glossary: The customer-profile and campaign-email system, which sends the dealer email for a test ride enquiry.

Also called: Exponea.

## Data flows

- Called by [[brompton-vsf (repo)]] (push, sends data): Sends the test-ride dealer email campaign. Cited at `brompton-vsf` `integrations/src/testRide/testRideService.ts:72-73` @ `81ca1423`.

## Domains

- **Book a Test Ride** (`vsf.testride`): The test-ride and store contact forms. The middleware gets an enquiry number from a Lambda, then emails the dealer through Bloomreach Engage. See [[book-a-test-ride]].

Source: `.wiki/systems.json`, checked on 2026-11-06.
%% wiki-concepts end %%

## Notes

