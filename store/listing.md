# App Store listing (draft)

The icon and screenshots beside this file are from the real game but provisional: the look may change, so run
`node tools/store.mjs` again once it's picked.

- **Name:** Wrong Way (check it's free in App Store Connect; fallback: Wrong Way: Pileup)
- **Subtitle (30 max):** They blink first.
- **Category:** Games > Action, then Racing
- **Price:** open
- **Age rating answers:** cartoon or fantasy violence, infrequent and mild (cars crash, nobody is shown). Nothing else applies.
- **Privacy:** Data Not Collected. The one-file build has no network code that runs, and saves only on the phone.
- **Flashing:** the game flashes and inverts. Settings has Less flashing, and it starts on for people who use Reduce Motion.

**Promotional text:** Every car drives itself now. Except yours.

**Description:**

It's the future. Every car is driven by Courteous, a company that takes safety very seriously and has written a long paper about it. You'd just like to drive.

Point your car at somebody and hold your nerve. They'll blink first. They'll swerve, into the car beside them, and that one into the next. You did that. With one thumb.

- Aim the crash: come at them from the left and they go right.
- Hold on longer for more damage. Too long and it's yours.
- Lorries can't turn. Remember that.
- The police are behind you whenever you behave.
- Keep a chain going and the film burns to a negative. Then go through everything.
- Five roads, each ending in a wall of police cars with no gap in it.
- A new road every day, the same for everyone.
- 30 charges for your rap sheet, and six cars to earn with them. Yes, one's an ice cream van.

No ads. No purchases. No signal needed. There is an end to the road, if you can get there.

**Keywords (100 max):** `car,crash,traffic,pileup,drive,dodge,arcade,one thumb,police,chase,endless,offline,racing,highway`

## Still needed to submit

1. An Apple Developer account ($99 a year) and the app's record in App Store Connect.
2. A thin app shell around `dist/index.html` (Capacitor): portrait only, status bar hidden, built and signed on a Mac or macOS CI.
3. A support address and a privacy policy page.
4. A run on a real iPhone: how the steering feels at 60 and 120 Hz, sound with the ringer off, and the notch.
