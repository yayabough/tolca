// One Tolca payment-check call per seller URL, over Tolca's partner route.
// Kept apart from main.js so it can be tested without the Apify runtime.

export const TOLCA_URL = 'https://tolca.tonbot.ca/partner/v1/payment-check';

/** Normalise the input: trimmed, de-duplicated http(s) URLs, max 1,000. */
export function cleanUrls(urls) {
    const seen = new Set();
    const out = [];
    for (const raw of Array.isArray(urls) ? urls : []) {
        const u = String(raw ?? '').trim();
        if (!/^https?:\/\/\S+$/i.test(u) || seen.has(u)) continue;
        seen.add(u);
        out.push(u);
        if (out.length >= 1000) break;
    }
    return out;
}

/** Flatten Tolca's answer into one dataset row (the full answer stays in `raw`). */
export function toRow(url, status, body) {
    if (status !== 200 || !body || typeof body !== 'object' || !body.action) {
        return {
            url,
            action: 'error',
            risk_score: null,
            reasons: [String(body?.error ?? body?.message ?? `HTTP ${status}`)],
            network: null,
            pay_to: null,
            amount_usd: null,
            invoice_sha256: null,
            valid_until: null,
            checked_at: new Date().toISOString(),
            receipt_url: null,
            raw: body ?? null,
        };
    }
    return {
        url,
        action: body.action ?? null,
        risk_score: body.risk_score ?? null,
        reasons: Array.isArray(body.reasons) ? body.reasons : [],
        network: body.invoice?.network ?? body.checks?.network?.value ?? null,
        pay_to: body.invoice?.payTo ?? null,
        amount_usd: body.invoice?.amount_usd ?? null,
        invoice_sha256: body.invoice_sha256 ?? null,
        valid_until: body.valid_until ?? null,
        checked_at: body.checked_at ?? new Date().toISOString(),
        receipt_url: body.receipt?.verify_url ?? null,
        raw: body,
    };
}

/** Check one URL. Returns { row, billable }: only a 200 verdict is billed. */
export async function checkOne(url, opts, fetchImpl = fetch) {
    const body = { url };
    if (opts.network) body.network = opts.network;
    if (opts.sellerName) body.seller_name = opts.sellerName;
    if (opts.liveSellerCheck) body.live_seller_check = true;
    let status = 0;
    let json = null;
    try {
        const res = await fetchImpl(TOLCA_URL, {
            method: 'POST',
            headers: {
                'content-type': 'application/json',
                'x-tolca-partner-key': opts.key,
                'user-agent': 'apify-x402-payment-check/0.1',
            },
            body: JSON.stringify(body),
            signal: AbortSignal.timeout(90_000),
        });
        status = res.status;
        json = await res.json().catch(() => null);
    } catch (e) {
        json = { error: `Tolca unreachable: ${String(e?.message ?? e).slice(0, 120)}` };
    }
    const row = toRow(url, status, json);
    return { row, billable: status === 200 && row.action !== 'error' };
}
