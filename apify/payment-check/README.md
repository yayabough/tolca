# x402 Payment Check: is this seller safe to pay?

Paste the paid URLs of x402 sellers. For each one, Tolca reads the seller's 402 payment request (it never pays it) and tells you whether an agent should pay it: **allow**, **review** or **block**, with the reasons, the invoice hash and an Ed25519-signed receipt.

Built for agent builders, wallet teams and x402 marketplaces that want to check a seller before money moves, or audit a whole catalog of x402 endpoints in one run.

## What it checks

- **Wallet:** the `payTo` address against the OFAC SDN list of crypto addresses, Circle's USDC freeze list and a crypto scam address list.
- **Token:** the asset is the official USDC contract on its network (13 networks, including Base, Solana, Polygon and Arbitrum).
- **Price and wallet vs the public listing:** the invoice is compared with the seller's listing in the Coinbase x402 Bazaar, and with the wallets Tolca has on record for that resource.
- **Seller domain:** against a crypto phishing domain list.
- **Seller company (optional):** a name you give is screened against US, UK, EU and Canadian sanctions lists.

## How to use it

1. Add one or more seller URLs in **Seller URLs** (one per line, up to 1,000 per run).
2. Optional: pick a **network** when sellers offer several (default Base), add the **seller company name**, or turn on **Compare with the seller's live 402**.
3. Run. Each URL becomes one row in the dataset.

## Input example

```json
{
    "urls": ["https://tolca.tonbot.ca/v1/sanctions-check"],
    "network": "base"
}
```

## Output example (simplified)

```json
{
    "url": "https://tolca.tonbot.ca/v1/sanctions-check",
    "action": "allow",
    "risk_score": 5,
    "reasons": [
        "Issuer check: this wallet is not frozen by Circle on Base.",
        "No blocking signal: address not on the sanctions lists checked, official USDC, expected network."
    ],
    "network": "eip155:8453",
    "pay_to": "0x35f0b86a7e33f561faf7cfa5654cad9162c4a17d",
    "amount_usd": 0.005,
    "invoice_sha256": "382546a0…",
    "valid_until": "2026-12-02T03:06:04.445Z",
    "receipt_url": "https://tolca.tonbot.ca/receipts/rcpt_079075a076b1190df3ea912f"
}
```

Every row also keeps Tolca's full answer in `raw` (all checks, sources and the signed receipt).

## Verdicts

- **allow**: no blocking signal; pay only the exact invoice whose hash is `invoice_sha256`, before `valid_until`.
- **review**: something does not match (for example a price or wallet different from the public listing). Confirm with the seller first.
- **block**: a sanctioned or frozen wallet, a fake token or a known scam. Do not pay.
- **error**: the check could not run (bad URL, no 402 found, timeout). Not billed.

## Pricing

$0.01 per seller checked, plus Apify platform usage. Rows marked `error` are not charged.

## Also available as a pay-per-call API

Agents can call the same check directly over x402, no account: `POST https://tolca.tonbot.ca/v1/payment-check` ($0.01 in USDC on Base or Solana). Docs: https://tolca.tonbot.ca/openapi.json. Accuracy results, published daily: https://tolca.tonbot.ca/accuracy

## Disclaimer

A first line of defence before an x402 payment: only addresses and companies already on official lists are detected. Not a full blockchain analytics or AML screening, and not legal advice.
