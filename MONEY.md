# How Wrong Way makes money

The design, the numbers in it, and why. The code is `game/shop.js` (what's for sale, when an ad may play) and
`game/rewards.js` (why you come back). `node test/money.mjs` checks every rule below. Prices were checked on
December 29, 2026 ET.

**The shape:** free to download. Ads between some drives, ads you choose to watch, full looks to buy once, and
a long list of small things to get with coins, which you earn by wrecking cars or buy in packs.
It's the standard plan for a small arcade game, with one line held: every price, countdown and number shown is true.

## 1. For sale

| Product | Store id | Price | What you get |
| --- | --- | --- | --- |
| No ads | `wrongway.noads` | $3.99 | No ads between drives; Keep driving and moving up a level need no watching |
| A full look | `wrongway.look.<id>` | $2.99 each, or 35,000 coins | That art style, for good |
| Diplomatic immunity | `wrongway.immunity` | $9.99 | No ads, every full look, including ones made later, and double coins from every drive. Not the extras: those stay something to collect |
| The same, early price | `wrongway.immunity.early` | $5.99 | Identical. Offered once, for 48 real hours, from drive 8. Then never again on that phone |

| 10,000 / 35,000 / 60,000 coins | `wrongway.coins.<n>` | $0.99 / $2.99 / $4.99 | Consumable. 10,000 is about a dollar, so any coin price can be read as money |

All but the coins are non-consumable, so Restore works and nothing expires. PAKO Forever, a close cousin, sells the same shape:
remove ads $2.99, everything $6.99, car packs $1.99. Traffic Rider asks $3.99 to remove ads.

**Looks:** The Grand Tour (a different style in every place) is free and the default, so everyone tastes what's for sale.
Scratched Film is earned with charges. Seven are for sale: Cut Paper, Machine Vision, Stained Light, Big Pixels, Ink Wash, Pen Plotter and Wet Oil Paint. Give a paid look in
`LOOKS` a `shop: 'look.<id>'`; the shop adds its row by itself. Its picture is a real moment on the road, baked by `tools/scenes.mjs`: a look
sells by its world, and the car alone looks much the same in all of them. Run it again when a look changes. A look must never play better.

**Left out on purpose**
- *A subscription or monthly pass.* It needs something new every month to be worth renewing. Come back to it if people are still playing on day 30.
- *Random boxes.* Both stores require published odds, and picking the duck yourself is more fun.

## Coins and extras

- **Earning:** every car you wreck is one coin, whatever the mode. A warrant pays 300. An ad pays 500, five a day. Someone who played before coins starts with one per car wrecked, up to 5,000.
- **Spending:** extras (`game/extras.js`: patterns, roof toppers, trails, wreckage, headlights; one of each worn) cost 1,500, 3,500 or 7,500 by tier. A full look costs 35,000, the same as the pack that buys it.
- **Pace, from bots at ten drives a day:** a weak player makes about 2,100 a day, a casual one 3,200, a good one 6,600. So a first extra takes a few drives, a big one two to four days, and a full look one to three weeks. The prices are in `COINS`.
- **Always said:** the price, what you'd have left, and when you're short, exactly how short. Buying with coins always asks first. No random boxes, nothing that expires, no countdowns on coins.
- **Earned things stay earned:** cars (charges), paints (wanted level, days at large) and Scratched Film can't be bought.
- **Coins live on the phone.** The stores don't restore a used-up pack, and there are no accounts, so the shop says "stay on this phone". A look bought with money does come back with Restore; one bought with coins doesn't.
- **A pack can't get lost on the way:** `collect()` hands over anything paid for, the game saves the coins and the receipt number, and only then does `finish()` tell the store. A crash in between pays out at the next launch, once.

Store rules, checked December 29, 2026 ET: Apple says bought currency may not expire (3.1.1), and allows rewards for watching an ad (3.2.2). Google says it may be used only in the app it was bought in.

## 2. Ads you choose

| Placement | When it's offered | What it gives | Limit |
| --- | --- | --- | --- |
| `continue` | After a crash or an arrest on a normal drive of 15 s or more, from the third drive on | Carry on from where you were | Once a drive. Never on today's road or in a duel |
| `double` | On the ticket from the third drive on, only when it would really take you up a level: "Watch an ad to become Prime suspect" | This drive's damages count twice towards your wanted level, not your score | 5 a day. A bot sees it once or twice in its first ten drives, then every few days |
| `try` | On a look you don't own | Three drives in it | None |
| `coins` | In the shop, and when one ad covers what you're short | 500 coins | 5 a day |

Say what is given before the ad plays. If no ad is ready, don't show the button. Closing the ad early gives nothing.

## 3. Ads between drives

After the ticket, on the way to the next drive: first after drive 6, then at most every 3rd drive, at least 2 minutes
after any other ad, 15 a day. Skipped after a record, a new car or a new paint. Early and regular because AppsFlyer finds
63% of a hypercasual game's 60-day ad income arrives on the first day. Loosen or tighten in `RULES` once there are real numbers.

Immunity only makes sense with three or more paid looks on sale. With the seven there are, buying everything it covers one by one comes to $24.92.

**Offers** (`shop.offer`): one a day at most. The early price on a ticket with anything new on it (a record, car, paint, charge, warrant or level), never straight after an ad; *No ads* straight after the 2nd ad and every
5th after that. Each closes with one tap.

## 4. Why you come back

- **Wanted level.** 22 levels, filled by lifetime damages, so even a bad drive moves the bar. Levels bring 11 paints. A bot with
  a casual thumb, driving 10 times a day, passes 6 levels on the first day and the last one around day 21; a good one takes 11 days. People will be slower.
- **Three warrants a day**, the same for everyone: one easy, one decent, one hard. All three are worth 40% of a level.
- **Days at large.** Drive today's road each day. Paints at 3, 7, 14 and 30 days. One missed day a week is forgiven by itself; saving a streak is never sold.
- **Rush hour.** Saturday and Sunday, damages count twice towards the wanted level.
- **So close.** Only when it's true: "$100,000 short of your worst".

The ticket shows one of these at a time, the best one: record, car, paint, level, days at large, warrant, so close, charge. The rest is under Details.

One reminder a day needs the phone app. Ask only after the second day on today's road.

## 5. Wiring it in

```js
import { LOOKS } from './looks.js';
import { makeShop, testProvider, nativeProvider } from './shop.js';
import { settle, again, wanted, warrants, atLarge, rushHour, soClose, seedFrom, PAINTS } from './rewards.js';
save.rewards ??= seedFrom(save.pay);                       // once, for people who already play
const box = (k) => ({ get: () => save[k], set: (v) => { save[k] = v; keep(); } });
const provider = globalThis.wwNative ? nativeProvider(wwNative) : testProvider({ ask, box: box('testShop') });
const shop = makeShop({ provider, box: box('shop'), looks: LOOKS, today }); shop.refresh();
```

- `ask(kind, text)` puts up a panel and resolves true or false. `'buy'` is yes or no. `'ad'` is a 3 second stand-in with a close button. Both must say *Test*.
- **Dead:** `if (shop.canContinue(s, save.runs))` show Keep driving before the ticket; `if (await shop.continueRun()) revive(s)`. Otherwise finish.
- **Finish:** `const got = settle(save.rewards, s, today())` after `book(s)`, then `soClose(s, save)`, then `const tried = shop.tried()` (the look, on the drive that ends a try). 
- **Double:** `if (s.pay >= got.to.left && shop.canDouble(save.runs) && await shop.double()) again(save.rewards, s, today())`.
- **Leaving the ticket:** `const good = result.best || result.cars.length || got.paints.length; const afterAd = await shop.between(save.runs, { good }); const o = shop.offer(save.runs, { glad, afterAd, tried })`. When a try has just ended, pass `good: true` to `between` so the question comes instead of an ad. It asks whether to keep the look, and doesn't count against the one a day.
- **Shop screen:** `shop.list()`. A null price means the store hasn't answered: show the row greyed out, never a guessed price. For the early row show `usual` struck through and `left` counting down. A Restore button is required by Apple.
- `Start over` in Settings must keep `save.shop` and `save.testShop`.

## 6. What's real now, and what waits

| Works in tomorrow's build | Waits on the stores |
| --- | --- |
| The whole shop, offers, ads timing and rewards, with a test shop that charges nothing and stand-in ads | Real charges: the app's record and the 13 products above in App Store Connect (No ads, immunity twice, seven looks, three coin packs), with the Paid Apps agreement, bank and tax forms in place |
| Restore, ownership, trying a look | Real ads: an AdMob account, the app live in a store, and an `app-ads.txt` on the website named in the listing |

Before submitting: the listing draft says "No ads. No purchases" and "Data Not Collected". Both stop being true with ads.
The app needs a privacy policy linked inside it and in the listing, the ad network declared in the privacy answers, and a way
to report a bad ad (guideline 2.5.18). Tell App Review how to reach the early price: finish 8 drives, the 8th with anything new on the ticket.
Fees: Apple takes 15% in its Small Business Program (one enrolment covers every app). Google Play takes 20% plus 5% for billing in the US, UK and Europe since June 30, 2026.

## 7. What it could earn

Downloads decide this, not the shop. These are estimates per download over its first few months, after store fees:

| | Per download | 1,000 downloads | 10,000 | 100,000 | Based on |
| --- | --- | --- | --- | --- | --- |
| Low | $0.05 | $50 | $500 | $5,000 | What ENYO, a small iOS game with ads and a $1.99 remove-ads purchase, really made in its first month: $15,800 from 303,000 downloads |
| Middle | $0.13 | $130 | $1,300 | $13,000 | $0.10 of ads, and 0.6% of players buying at about $5 |
| High | $0.29 | $290 | $2,900 | $29,000 | $0.22 of ads (AppsFlyer's 90-day figure for hypercasual games) and 1.5% buying at about $5.50 |

- **$1,000 takes about 3,400 to 20,000 downloads.** The middle and high buying rates are guesses: RevenueCat's middle for games is 1%, from apps built around paying.
- **Retention is the lever.** The middle mobile game keeps under 4% of players to day 7; the best quarter keep 6 to 7%.
- **Buying downloads almost surely loses money.** A US iPhone install costs dollars and earns cents. Free posts are the plan; pay only to boost a video that is already bringing people in.
- AdMob pays out once $100 has built up, so the first ad money takes a while.

After the first 1,000 downloads look at three numbers: day 1 and day 7 return, ads watched per player per day, and share who buy.
If fewer than 0.3% buy, change the offer. If day 1 return is under 20%, fix the game first and loosen the ads.

## Sources

- Apple: [review guidelines](https://developer.apple.com/app-store/review/guidelines/), [Small Business Program](https://developer.apple.com/app-store/small-business-program/), [submission requirements](https://developer.apple.com/support/upcoming-requirements/)
- Google: [Play service fees](https://support.google.com/paymentscenter/answer/112622?hl=en-GB), [rewarded ad rules](https://support.google.com/admob/answer/7313578?hl=en), [app-ads.txt](https://support.google.com/admob/answer/9363762?hl=en), [payment threshold](https://support.google.com/admob/answer/2772208?hl=en)
- Prices: [PAKO Forever](https://apps.apple.com/us/app/pako-forever/id1352933197), [Traffic Rider](https://apps.apple.com/us/app/traffic-rider/id951744068)
- Earnings: [ENYO's first month](https://toucharcade.com/2016/10/17/enyo-first-month-numbers-show-iap-vs-ads-revenue/) (2016), [AppsFlyer 2026, summarized](https://gamedevreports.substack.com/p/appsflyer-app-monetization-in-2026?open=false), [RevenueCat 2026, games](https://www.revenuecat.com/state-of-subscription-apps-2026-gaming), [GameAnalytics 2026, summarized](https://gamedevreports.substack.com/p/gameanalytics-mobile-and-pc-game)
