# App Store Connect, from here

Everything that can be done through Apple's API, run by `.github/workflows/store.yml` when a commit message asks:

- `[store-check]`: are the four secrets here, is the app's record there, what state is everything in. Registers the
  bundle id if Apple doesn't have it. Changes nothing else.
- `[testflight]`: archive, sign, have Apple check it, upload it, and give it to the account's own people (group Team).
- `[store-fill]`: the products (`products.py`), the listing (`listing.json`) and the pictures (`store/*.png`).

Nothing here submits for review; `store_release.py --submit` does, by hand, when the owner says so.

`testflight_testers.py`, `store_listing.py`, `store_screenshots_upload.py` and `store_release.py` are copies of the ones in
pbordjadze/paint-by-number's `ci/`, where they ship a live app; only the ids and words are ours. Secrets, the same four:
`ASC_KEY_ID`, `ASC_ISSUER_ID`, `ASC_KEY_P8`, `APPLE_TEAM_ID`.

Apple's API can't make the app's record or answer App Privacy: those two are done by hand in App Store Connect.
