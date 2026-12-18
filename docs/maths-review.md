# Pricing maths change: the client counts once

Approved by the owner as built on 2026-12-18 and merged into `proto/scrapbook-landing` (live once that reaches main). Existing clients were not converted: one saved with its own rate on a type other than Individual now quotes lower, as the tables show. Saved jobs keep their prices. Prices below are the fair price, computed by the old engine and the new one with the same inputs.

## What changes

1. **The client counts once.** Before, a saved client's own rate multiplier and its client type both multiplied the price, so a Corporate client saved at ×2.2 was charged ×2.2 twice (×4.84). Now a saved client's own multiplier, when it is anything but 1, *is* that client's rate and takes the place of the type's. A client left at 1 (the default), or a quote with no saved client, is priced by the client type, as before.
2. **Supplies and travel are passed on at cost.** Before, the client multiplier and the buffer also scaled supplies and travel, while the ledger said "added as they are". Now the buffer pads the work only, and supplies and travel are added after it at their own amounts. The platform fee still applies to everything, because the platform takes its cut of the whole invoice.

Nothing else moves: complexity, usage, licence term, exclusivity, rush, revisions, the $50 minimum, and Budget/Premium at 80% and 130% of fair.

## Before and after

| | Quote | Settings | Before | After | Change |
|---|---|---|---:|---:|---:|
| No saved client | Commercial photo day (the landing's example) | $1,200 day · Startup · Commercial, 1 year | $2,304 | $2,304 | same |
| | Logo, 12 hours | $35/hr × 12 · Complex · Agency · Commercial | $1,411 | $1,411 | same |
| | Wedding photography day | $1,800 · Individual · travel $150 · buffer 10% | $2,145 | $2,130 | −1% |
| | Mural with supplies | $900 · Agency · supplies $400 · buffer 15% | $2,012 | $1,952 | −3% |
| | Session on a platform taking 10% | $150 × 3 · Startup · travel $60 · fee 10% | $660 | $660 | same |
| Saved client | Corporate client left at ×1 (the default) | $1,200 · Corporate · own ×1 | $2,640 | $2,640 | same |
| | Individual client at ×1.3 | $500 · Individual · own ×1.3 | $650 | $650 | same |
| | Startup client at ×1.2 (like the sample Northwind) | $200 · Startup · own ×1.2 · Commercial | $461 | $384 | −17% |
| | Agency client at ×1.5 (like the sample Atlas & Co) | $35/hr × 12 · Agency · own ×1.5 · Complex · Commercial | $2,117 | $1,411 | −33% |
| | Corporate client at ×2.2 (like the sample Helix) | $5,000 · Corporate · own ×2.2 · Masterpiece · Exclusive | $121,000 | $55,000 | −55% |
| | Corporate client at ×0.9 (meant as a discount) | $1,200 · Corporate · own ×0.9 | $2,376 | $1,080 | −55% |
| | Client at ×1.5 with travel and supplies | $800 · Individual · own ×1.5 · supplies $100 · travel $300 | $1,800 | $1,600 | −11% |

## The one call to make

Prices only move for **saved clients whose own multiplier is not 1 and whose client type is not Individual** (and, slightly, for quotes with a buffer plus supplies or travel). Under the new rule such a multiplier is read as the client's whole rate. Anyone who set, say, ×0.9 on a Corporate client meaning "10% off my corporate price" will see that client's new quotes drop to 0.9× their base (the −55% row).

Two ways to ship it:

- **As built:** the multiplier is the client's own rate from now on. Simple to explain. The client form now says "Leave at 1 to price them by their client type. Any other number is their own rate, used in place of the type's."
- **Keep today's prices for clients already saved:** a one-time conversion multiplies each existing client's multiplier by its type's (×0.9 on Corporate becomes ×1.98), so no existing client's quotes change. New and edited clients follow the new rule.

## What it does not touch

- Saved jobs keep the price they were saved with; their invoices and PDFs use that saved price.
- The landing's worked example is unchanged ($2,304).

## Where it shows

- Quote, Who step: the saved-client menu shows each client's effective rate, and picking one with its own rate says it replaces the type's.
- Quote, price step: the ledger shows one client line ("Helix Media Group's own rate ×2.2, in place of the Corporate ×2.2 rate"), then the buffer, then supplies and travel at cost.
- Clients: the card and detail page show the rate a quote will use; the form explains the field.
