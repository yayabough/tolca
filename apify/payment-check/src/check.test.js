import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkOne, cleanUrls, TOLCA_URL } from './check.js';

const ALLOW = {
    action: 'allow',
    risk_score: 5,
    reasons: ['No blocking signal.'],
    invoice: { network: 'eip155:8453', payTo: '0xabc', amount_usd: 0.005 },
    invoice_sha256: 'h',
    valid_until: '2026-12-02T03:06:04Z',
    checked_at: '2026-12-02T02:56:04Z',
    receipt: { verify_url: 'https://tolca.tonbot.ca/receipts/rcpt_1' },
};

const fakeFetch = (status, body, seen = []) => async (url, init) => {
    seen.push({ url, init });
    return { status, json: async () => body };
};

test('cleanUrls keeps unique http(s) URLs only', () => {
    assert.deepEqual(cleanUrls([' https://a.x/p ', 'https://a.x/p', 'ftp://b', '', null, 'http://c.y']), ['https://a.x/p', 'http://c.y']);
    assert.deepEqual(cleanUrls(undefined), []);
});

test('a 200 verdict becomes a billable row, request goes to the partner route', async () => {
    const seen = [];
    const { row, billable } = await checkOne('https://s.x/api', { key: 'k', network: 'base', sellerName: 'Acme', liveSellerCheck: true }, fakeFetch(200, ALLOW, seen));
    assert.equal(billable, true);
    assert.equal(row.action, 'allow');
    assert.equal(row.pay_to, '0xabc');
    assert.equal(row.receipt_url, 'https://tolca.tonbot.ca/receipts/rcpt_1');
    assert.equal(seen[0].url, TOLCA_URL);
    assert.equal(seen[0].init.headers['x-tolca-partner-key'], 'k');
    assert.deepEqual(JSON.parse(seen[0].init.body), { url: 'https://s.x/api', network: 'base', seller_name: 'Acme', live_seller_check: true });
});

test('a non-200 answer is an error row and is not billed', async () => {
    const { row, billable } = await checkOne('https://s.x/api', { key: 'bad' }, fakeFetch(401, { error: 'invalid or expired partner key' }));
    assert.equal(billable, false);
    assert.equal(row.action, 'error');
    assert.deepEqual(row.reasons, ['invalid or expired partner key']);
});

test('a network failure is an error row and is not billed', async () => {
    const boom = async () => { throw new Error('ECONNRESET'); };
    const { row, billable } = await checkOne('https://s.x/api', { key: 'k' }, boom);
    assert.equal(billable, false);
    assert.match(row.reasons[0], /unreachable/);
});
