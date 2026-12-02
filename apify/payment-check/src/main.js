import { Actor, log } from 'apify';
import { checkOne, cleanUrls } from './check.js';

await Actor.init();

const input = (await Actor.getInput()) ?? {};
const urls = cleanUrls(input.urls);
const key = process.env.TOLCA_PARTNER_KEY ?? '';

if (!key) {
    await Actor.fail('Missing TOLCA_PARTNER_KEY: set it as a secret environment variable of this Actor.');
}
if (!urls.length) {
    await Actor.fail('Add at least one seller URL (http or https) in "Seller URLs".');
}

const opts = {
    key,
    network: typeof input.network === 'string' ? input.network.trim() : '',
    sellerName: typeof input.sellerName === 'string' ? input.sellerName.trim() : '',
    liveSellerCheck: input.liveSellerCheck === true,
};

log.info(`Checking ${urls.length} seller URL(s) with Tolca payment-check.`);
const counts = { allow: 0, review: 0, block: 0, error: 0 };

// Three at a time: polite to Tolca and to the sellers it reads.
const queue = [...urls];
async function worker() {
    while (queue.length) {
        const url = queue.shift();
        const { row, billable } = await checkOne(url, opts);
        counts[row.action] = (counts[row.action] ?? 0) + 1;
        await Actor.pushData(row);
        if (billable) await Actor.charge({ eventName: 'payment-check' });
        log.info(`${row.action.toUpperCase()} ${url}`);
    }
}
await Promise.all([worker(), worker(), worker()]);

log.info(`Done: ${counts.allow} allow, ${counts.review} review, ${counts.block} block, ${counts.error} error (errors are not billed).`);
await Actor.exit();
