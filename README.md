# Duo Roll

A Clash Royale deck generator for 2v2. Roll two complementary decks, or generate one deck for solo queue. Lock or ban cards, adjust Evolution, Hero, and Wild slots, and choose a Tower Troop. Copy a deck into Clash Royale from the import link or scan its QR code.

## Run locally

Serve the static files from `docs/`. From the repository root, run:

```sh
python3 -m http.server 8000 --directory docs
```

Open [localhost:8000](http://localhost:8000). The app has no build step or runtime API credentials.

## GitHub Pages

In **Settings → Pages**, choose **Deploy from a branch**, select `main` and `/docs`, and save. GitHub Pages deploys pushes that change the published files. The app uses relative paths so it works from the repository's Pages URL or a custom domain.

The roster and forms are a dated snapshot. Update `docs/cards.js`, `docs/forms.js`, and the corresponding artwork when cards or forms change. The generator drafts each deck in `docs/engine.js` using card roles, win-condition styles, and card synergies from `docs/meta.js`.

## Credits

Unofficial fan project. Clash Royale and card artwork belong to Supercell. In-app methodology lists card catalog and deck data sources. The QR library's MIT notice is in `docs/vendor/LICENSE.txt`.

## Tests

Run `npm test` with Node.js 22 or newer (no dependencies). `npm run benchmark` runs 10,000 duo rolls per mode on POSIX shells. The deterministic regression tests cover card constraints, recent-history novelty, style costs, solo spells, loadout slots and import IDs. GitHub Actions runs the regression suite on pushes and pull requests. The browser keeps the last 30 successful rolls locally; the last five are used for exact-deck exclusion and the longer window reduces overused cards. Solo rolls require both a small and a heavy spell; incompatible locks or bans can therefore return no result.
