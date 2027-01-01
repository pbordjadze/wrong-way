# App Store listing (draft)

The icon and screenshots beside this file are from the real game: `node tools/build.mjs && node tools/store.mjs` takes them again.

- **Name:** Wrong Way: Pileup, as made in App Store Connect on December 30, 2026. The name under the icon stays Wrong Way.
- **Subtitle (30 max):** They blink first.
- **Category:** Games > Action, then Racing
- **Price:** free, with ads and purchases (`store/connect/products.json` has every product, its id and price)
- **Age rating answers:** cartoon or fantasy violence, infrequent and mild (cars crash, nobody is shown). Nothing else applies.
- **Age rating, continued:** say yes to advertising. There are no loot boxes and no gambling.
- **Privacy answers:** the game itself collects nothing. AdMob does, for third-party advertising, not used to track:
  coarse location (from the IP address), device ID, product interaction, advertising data, crash and performance data. Check
  the list against Google's own page for the AdMob version in `app/package.json` on the day. Tracking: no.
- **Privacy policy address:** `https://paulbordjadze.com/wrong-way/privacy` (open to anyone once this is on main).
- **Support address:** `https://paulbordjadze.com/wrong-way/support`, which gives support@paulbordjadze.com.
- **Review notes:** no account and nothing to sign in to. Restore purchases is at the bottom of the Shop.
- **Flashing:** the game flashes and inverts. Settings has Less flashing, and it starts on for people who use Reduce Motion.

**Promotional text:** Every car drives itself now. Except yours.

**Description:**

It's the future. Every car is driven by Courteous, a company that takes safety very seriously and has written a long paper about it. You'd just like to drive.

Point your car at somebody and hold your nerve. They'll blink first. They'll swerve, into the car beside them, and that one into the next. You did that. With one thumb.

- Aim the crash: come at them from the left and they go right.
- Hold on longer for more damage. Too long and it's yours.
- Lorries can't turn. Remember that.
- The police catch up whenever you behave.
- Keep a chain going and the film burns to a negative. Then go through everything.
- Five roads, each ending in a wall of police cars with no gap in it.
- A new road every day, the same for everyone.
- Dare a friend: send them your road and your damage.
- Nine art styles, and a garage of paints, toppers and trails.
- 30 charges for your rap sheet, and six cars to earn with them. Yes, one's an ice cream van.

Free, with ads. One purchase turns them off for good. Works without a signal. There is an end to the road, if you can get there.

**Keywords (100 max):** `car,crash,traffic,pileup,drive,dodge,arcade,one thumb,police,chase,endless,offline,racing,highway`

## Still needed to submit

What a machine can do is in `store/connect/` (its README): signing, uploading, the products, the words and the pictures.
`store/connect/listing.json` is what's sent; keep the words above and there the same. By hand, in App Store Connect:

1. Apps > + > New App: iOS, the name, English (U.S.), bundle id `com.paulbordjadze.wrongway`, any SKU (`wrongway`).
2. App Privacy: the answers above.
3. App Review Information: a name, phone and email.
4. The first time only: tick the products on the version's page, so they're reviewed with it.
