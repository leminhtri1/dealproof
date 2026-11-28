# Dealproof

[![make.fun · black-friday-deal-finder-01](https://make.fun/badge/black-friday-deal-finder-01.svg)](https://make.fun/bounty/black-friday-deal-finder-01?utm_source=github&utm_medium=readme&utm_campaign=black-friday-deal-finder-01)
[![rank](https://make.fun/badge/black-friday-deal-finder-01/leminhtri1/dealproof/rank.svg)](https://make.fun/bounty/black-friday-deal-finder-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=black-friday-deal-finder-01)
[![reward](https://make.fun/badge/black-friday-deal-finder-01/leminhtri1/dealproof/reward.svg)](https://make.fun/bounty/black-friday-deal-finder-01?utm_source=github&utm_medium=readme&utm_campaign=black-friday-deal-finder-01)

**Dealproof** is a Black Friday and Cyber Monday 2026 deal finder: 356 deals at 63 stores, each read from one of 16 Black Friday deals roundups updated on Nov 28, that names the store, the sale price and the regular price, with the time it was read, the page it was read on, a link to the product at the store, and an honest verdict on whether it is really a deal. Only deals backed twice are listed: besides the roundup, the store's own page confirmed the price, another store's price was compared, or the roundup flagged it as the lowest price it has tracked. Routine sales and deals whose store page showed a higher price are left out.

## What it does

- **Search and filter** by category, discount (20/40/60%+), verdict and store, with live counts beside every choice; sort by deal score, % off, dollars saved, price or check time. Filters live in the address, so a filtered view can be shared.
- **Is it really a deal?** Every deal gets one verdict with its evidence: *Lowest price yet* (the source flags it as the lowest it has tracked), *Strong deal*, *Fair sale*, *Routine sale*, *Check the was-price* (70%+ off a list price the item rarely sells at) or *Padded was-price* (another store lists the same item lower, so the real discount is smaller).
- **One card per product** by default (its best offer, naming the other stores), or every store's offer with one click.
- **Second check on the store page**: where the store's own page states its price (Walmart, Samsung, most brand stores), it was read again; the card says whether it showed the same price or a lower one; deals whose page showed a higher price are left out.
- **Fake-sale watch**: every padded regular price drawn as two bars, the discount the store claims and the real one measured from another store's regular price for the same item (some "deals" cost more than another store's regular price), plus the prices that had gone back up on the store's own page, with both readings and their times.
- **Shortlist**: save deals with the star; the shortlist totals what you pay and save, splits it by store, points out anything another store sells for less, and can be shared as a link.
- **Proof on every card**: ticks for what backs the deal — the roundup, the store page, the other stores compared, the lowest-tracked flag.
- **Compare stores**: products found at several stores, each store's price side by side, cheapest marked.
- **Deal page**: the price math, the deal score, every store's price, and exactly where and when the price was read.
- Works on a phone: one-column cards and a filter sheet.

## How the deals were gathered

`research/extract-nbc.mjs` reads the product offers embedded in each roundup page (product, store, sale and list price, store link, the page's own "lowest price ever" flag); `research/build-deals.mjs` merges them, drops anything without both prices, groups the same product across stores (by cleaned name, or by the store's own item number when two roundups name it differently) and assigns the verdicts. `research/check-stores.mjs` then reads each product page at stores that allow it and records what it showed in `research/store-checks.json`; the build attaches that to each deal, judged against the roundup's current price (a page that cannot be read again keeps its earlier reading, with that reading's time). `research/refresh-sources.mjs` copies each page's last-updated time into `research/sources.json`.

Rebuild: download the pages and run `extract-nbc.mjs` on each, then `refresh-sources.mjs`, `build-deals.mjs ... --all`, `check-stores.mjs`, and `build-deals.mjs` with the store checks. `research/deals-log.md` lists every deal with where and when it was read. The sources are listed on the site's *How we check* page.

## Run it

```sh
node serve.ts                # http://localhost:8080
node tools/shoot.mjs         # screenshots/ from shots.json (headless Chrome)
node tools/validate.mjs      # hand-in, screenshots, references, data and a browser test
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Static files under `app/`, plain ES modules and CSS, no build step and no network requests.
