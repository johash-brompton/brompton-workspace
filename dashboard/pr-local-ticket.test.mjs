import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { enrichPrLists, localTicketFields, shippedListsPr } from './pr-local-ticket.mjs';

const pr = (number, url) => ({
  ticketId: 'BS-1400',
  number,
  url: url || `https://github.com/Brompton-Bicycle/brompton-vsf/pull/${number}`,
  title: '[BS-1400] - address',
});

test('shippedListsPr matches this pull request by URL or by #number, not a longer number', () => {
  const item = pr(1835);
  assert.equal(shippedListsPr(`dev @ abcdef12 (brompton-vsf #1835)`, item), true);
  assert.equal(shippedListsPr(item.url, item), true);
  assert.equal(shippedListsPr('dev @ abcdef12 (brompton-vsf #1834)', item), false);
  assert.equal(shippedListsPr('dev @ 1835abcd', item), false);
  assert.equal(shippedListsPr(['dev @ aa (brompton-vsf #12)', 'dev @ bb (brompton-vsf #1835)'], item), true);
  assert.equal(shippedListsPr(undefined, item), false);
  assert.equal(shippedListsPr('', item), false);
});

test('localTicketFields copies title, stage and whether this PR is the one that shipped', () => {
  const manifest = {
    title: 'Change Address format on Store Page',
    workflowStage: 'IN_REVIEW',
    shippedTo: 'dev @ abcdef12 (brompton-vsf #1834)',
  };
  assert.deepEqual(localTicketFields('BS-1400', manifest, pr(1834)), {
    id: 'BS-1400',
    stage: 'IN_REVIEW',
    title: 'Change Address format on Store Page',
    shipped: true,
  });
  assert.equal(localTicketFields('BS-1400', manifest, pr(1835)).shipped, false);
  assert.equal(localTicketFields('BS-1400', null, pr(1835)), null);
  assert.deepEqual(localTicketFields('BS-1400', {}, pr(1835)), {
    id: 'BS-1400',
    stage: '',
    title: '',
    shipped: false,
  });
});

test('enrichPrLists leaves a PR alone when the ticket folder is missing and stamps title and shipped when it is not', async () => {
  const data = {
    needsReview: [{ ...pr(1, 'https://github.com/Brompton-Bicycle/brompton-vsf/pull/1'), ticketId: 'BS-9999' }],
    mine: [{ ...pr(1835), ticketId: 'BS-4037' }, { ticketId: 'nope', number: 9, url: 'https://example/9' }],
    recent: [pr(1834)],
  };
  const manifests = {
    'BS-1400': { title: 'Change Address format on Store Page', workflowStage: 'IN_REVIEW', shippedTo: 'dev @ aa (brompton-vsf #1834)' },
    'BS-4037': { title: 'crypto-browserify upgrades', workflowStage: 'DONE', shippedTo: 'https://github.com/Brompton-Bicycle/brompton-vsf/pull/1835' },
  };
  const out = await enrichPrLists(data, async (id) => (Object.hasOwn(manifests, id) ? manifests[id] : null));
  assert.equal(out.needsReview[0].localTicket, undefined);
  assert.deepEqual(out.mine[0].localTicket, {
    id: 'BS-4037',
    stage: 'DONE',
    title: 'crypto-browserify upgrades',
    shipped: true,
  });
  assert.equal(out.mine[1].localTicket, undefined);
  assert.equal(out.recent[0].localTicket.shipped, true);
  assert.equal(out.recent[0].localTicket.title, 'Change Address format on Store Page');
  assert.equal(data.mine[0].localTicket, undefined);
});

test('server withLocalTickets reads the manifest through enrichPrLists', () => {
  const src = fs.readFileSync(new URL('./server.mjs', import.meta.url), 'utf8');
  assert.match(src, /enrichPrLists\(/);
});
