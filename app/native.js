// The phone's side of the game, bundled into the app only. It puts `wwNative` on the page before the game starts;
// game/phone.js and game/shop.js are the only things that look for it.
import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { Share } from '@capacitor/share';
import { App } from '@capacitor/app';
import { LocalNotifications } from '@capacitor/local-notifications';
import { NativePurchases, PURCHASE_TYPE } from '@capgo/native-purchases';
import { AdMob, RewardAdPluginEvents as R, InterstitialAdPluginEvents as I } from '@capacitor-community/admob';
import IDS from './ids.json';

const platform = Capacitor.getPlatform(), ids = IDS[platform] || IDS.android, IOS = platform === 'ios';

// ---- the shop: Apple's and Google's own. Things bought once, and coins, which can be bought again ----
// Nothing is finished by the plugin itself (capacitor.config.json too, for what arrives before this runs): a coin pack is
// finished only once the game has saved the coins, so a crash in between hands them over at the next launch instead.
const coins = (id) => /\.coins\./.test(id || ''), ready = NativePurchases.configure({ autoFinishTransactions: false }).catch(() => {});
const finish = (t) => NativePurchases.finishTransaction({ transactionId: t }).catch(() => {}), use = (t) => (IOS ? NativePurchases.finishTransaction({ transactionId: t }) : NativePurchases.consumePurchase({ purchaseToken: t }));
const waiting = async () => { await ready; return (await NativePurchases.getUnfinishedTransactions()).transactions; };
const paid = (t) => (IOS ? !t.revocationDate : t.purchaseState === undefined || t.purchaseState === 'PURCHASED' || t.purchaseState === '1');
const owned = async () => [...new Set((await NativePurchases.getPurchases({ productType: PURCHASE_TYPE.INAPP, onlyCurrentEntitlements: true })).purchases.filter((t) => paid(t) && !coins(t.productIdentifier)).map((t) => t.productIdentifier))];
const listeners = [];
NativePurchases.addListener('transactionUpdated', () => listeners.forEach((f) => f()));
const shop = {
  async products(list) { return (await NativePurchases.getProducts({ productIdentifiers: list, productType: PURCHASE_TYPE.INAPP })).products.map((p) => ({ id: p.identifier, price: p.priceString })); },
  async buy(id) {
    try { await ready; const t = await NativePurchases.purchaseProduct({ productIdentifier: id, productType: PURCHASE_TYPE.INAPP, isConsumable: coins(id), autoAcknowledgePurchases: false }); if (paid(t) && !coins(id)) await finish(t.transactionId); return paid(t) ? 'bought' : 'pending'; }
    catch (e) { const s = `${e?.code || ''} ${e?.message || e}`; if (/cancel/i.test(s)) return 'cancelled'; if (/pending|deferred/i.test(s)) return 'pending'; if (/already_owned/i.test(s)) return 'bought'; throw e; }
  },
  owned,
  async collect() { const got = []; for (const t of await waiting()) { if (!paid(t)) continue; if (coins(t.productIdentifier)) got.push({ sku: t.productIdentifier, tx: t.transactionId }); else await finish(t.transactionId); } return got; },
  async finish(tx) { await new Promise((r) => setTimeout(r, 400)); await use(tx); }, // a moment for the phone to write the coins down
  async restore() { await NativePurchases.restorePurchases(); return owned(); },
  onChange(f) { listeners.push(f); },
};

// ---- ads: never personalised, so there's no tracking question to ask ----
const have = { rewarded: false, interstitial: false }, loading = { rewarded: false, interstitial: false };
let up = null, showing = null, privacy = false;
function warm() { // the first call may show Google's consent form, where the law asks for one
  return up ||= (async () => {
    let c = await AdMob.requestConsentInfo(); if (c.isConsentFormAvailable && c.status === 'REQUIRED') c = await AdMob.showConsentForm();
    privacy = c.privacyOptionsRequirementStatus === 'REQUIRED';
    if (!c.canRequestAds) throw new Error('no consent, no ads');
    await AdMob.initialize({ initializeForTesting: !IDS.live, maxAdContentRating: 'Teen' });
    load('rewarded'); load('interstitial');
  })().catch((e) => { up = null; console.warn('ads', e?.message || e); });
}
async function load(kind) {
  if (have[kind] || loading[kind]) return; loading[kind] = true;
  const o = { adId: ids[kind], isTesting: !IDS.live, npa: true, immersiveMode: true };
  try { await (kind === 'rewarded' ? AdMob.prepareRewardVideoAd(o) : AdMob.prepareInterstitial(o)); have[kind] = true; } catch { setTimeout(() => load(kind), 60e3); } finally { loading[kind] = false; }
}
function shown(kind) { // resolves when the ad has gone: true if it was seen (or, for a rewarded one, earned)
  if (!have[kind] || showing) return Promise.resolve(false);
  have[kind] = false;
  return new Promise((ok) => {
    let got = false; const done = (v) => { if (!showing) return; clearTimeout(showing.t); showing = null; load(kind); ok(v); };
    // `on` is wired once, below; if the phone never says the ad opened, don't leave the player waiting on it
    showing = { kind, t: setTimeout(() => done(false), 8000), open() { clearTimeout(this.t); got ||= kind === 'interstitial'; }, earn() { got = true; }, gone() { setTimeout(() => done(got), 120); }, fail() { done(false); } };
    (kind === 'rewarded' ? AdMob.showRewardVideoAd() : AdMob.showInterstitial()).catch(() => showing?.fail());
  });
}
for (const [e, f] of [[R.Showed, 'open'], [R.Rewarded, 'earn'], [R.Dismissed, 'gone'], [R.FailedToShow, 'fail'], [I.Showed, 'open'], [I.Dismissed, 'gone'], [I.FailedToShow, 'fail']]) AdMob.addListener(e, () => showing?.[f]());
const ads = { warm, ready: (kind) => have[kind] && !showing, rewarded: () => shown('rewarded'), interstitial: () => shown('interstitial'), hasPrivacyForm: () => privacy, privacyForm: () => AdMob.showPrivacyOptionsForm() };

// ---- one reminder a day, for the next week, laid again each time the game opens. Nothing is sent from anywhere ----
const notes = {
  async allow() { return (await LocalNotifications.requestPermissions()).display === 'granted'; },
  async lay(list) { // [{ at: Date, text }]; an empty list takes them all back
    const was = (await LocalNotifications.getPending()).notifications; if (was.length) await LocalNotifications.cancel({ notifications: was.map(({ id }) => ({ id })) });
    if (list.length) await LocalNotifications.schedule({ notifications: list.map((n, i) => ({ id: i + 1, title: 'Wrong Way', body: n.text, schedule: { at: n.at }, isExactNotification: false })) });
  },
};

// ---- knocks, sharing, and Android's back button ----
const knock = { light: () => Haptics.impact({ style: ImpactStyle.Light }), medium: () => Haptics.impact({ style: ImpactStyle.Medium }), heavy: () => Haptics.impact({ style: ImpactStyle.Heavy }), success: () => Haptics.notification({ type: NotificationType.Success }), error: () => Haptics.notification({ type: NotificationType.Error }) };
App.addListener('backButton', () => { const e = new CustomEvent('wwback', { cancelable: true }); if (dispatchEvent(e)) App.minimizeApp(); });
// a dare opened from its web page: wrongway://dare/<code>
const dare = (url) => /^wrongway:\/\/dare\/([0-9a-z-]{3,40})$/i.exec(url || '')?.[1];
App.addListener('appUrlOpen', ({ url }) => { const code = dare(url); if (!code) return; globalThis.wwDare = code; dispatchEvent(new CustomEvent('wwdare', { detail: code })); });
globalThis.wwNative = { platform, buzz: (k) => { knock[k]?.().catch(() => {}); }, share: (o) => Share.share(o).catch((e) => { if (!/cancel/i.test(String(e?.message))) throw e; }), shop, ads, notes };
