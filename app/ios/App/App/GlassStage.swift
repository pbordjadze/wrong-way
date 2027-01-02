import SwiftUI
import UIKit
import WebKit
import Capacitor

// The Liquid look (game/look-liquid.js says what is sent). Everything here is public UIKit: UIGlassEffect in
// UIVisualEffectViews, moved to wherever the game says its cars are. The page is see-through and lies on top.
@available(iOS 26.0, *)
final class GlassStage: UIView {
    private struct Kind { var w = 0.0, h = 0.0, top = 0.0, end = 0.0; var lamp = -1; var eyes = false, big = false }

    @MainActor private final class Car {
        let view = UIVisualEffectView(effect: nil), eyes = [UIView(), UIView()], panes = [UIView(), UIView()] // two headlights; the windscreen and the rear window
        var kind = "", colour = -1, state = -1, open = -1.0, seen = 0
        init() {
            view.isUserInteractionEnabled = false
            for p in panes { p.backgroundColor = UIColor(white: 0.01, alpha: 0.5); p.layer.cornerCurve = .continuous }
            for e in panes + eyes { view.contentView.addSubview(e) }
        }
    }

    private let road = CALayer(), under = CALayer()
    private let wrecks = GlassStage.container(spacing: 16) // close enough and they run together
    private let traffic = GlassStage.container(spacing: 0), menus = GlassStage.container(spacing: 0)
    private let hud = UIVisualEffectView(effect: nil)
    private var tiles: [CALayer] = [], lights: [CALayer] = [], images: [String: CGImage] = [:]
    private var kinds: [String: Kind] = [:], cars: [Int: Car] = [:], spare: [Car] = [], items: [UIVisualEffectView] = [], tick = 0
    private var tileKey = "", lightKeys: [String] = [], melts: [() -> Void] = [] // a melt is animated, so it waits until the still part of the frame is done

    private static func container(spacing: CGFloat) -> UIVisualEffectView {
        let effect = UIGlassContainerEffect(); effect.spacing = spacing
        let view = UIVisualEffectView(effect: effect); view.isUserInteractionEnabled = false
        return view
    }

    override init(frame: CGRect) {
        super.init(frame: frame)
        backgroundColor = .black; clipsToBounds = true; isHidden = true; isUserInteractionEnabled = false
        road.anchorPoint = .zero; layer.addSublayer(road); layer.addSublayer(under)
        for _ in 0..<3 { let t = CALayer(); t.anchorPoint = .zero; road.addSublayer(t); tiles.append(t) }
        for v in [wrecks, traffic, menus] { v.frame = bounds; v.autoresizingMask = [.flexibleWidth, .flexibleHeight]; addSubview(v) }
        overrideUserInterfaceStyle = .dark // night: smoked glass, whatever the phone is set to
        menus.contentView.addSubview(hud)
    }
    required init?(coder: NSCoder) { fatalError("not from a nib") }

    private static func glass(_ style: UIGlassEffect.Style, _ colour: Int, _ alpha: CGFloat = 1) -> UIGlassEffect {
        let e = UIGlassEffect(style: style)
        if colour >= 0 { e.tintColor = Self.colour(colour, alpha) }
        return e
    }
    private static func colour(_ c: Int, _ alpha: CGFloat) -> UIColor { UIColor(red: CGFloat(c >> 16 & 255) / 255, green: CGFloat(c >> 8 & 255) / 255, blue: CGFloat(c & 255) / 255, alpha: alpha) }

    func take(_ m: [String: Any]) {
        switch m["t"] as? String {
        case "on": begin(m["kinds"] as? [String: [String: Any]] ?? [:])
        case "off": end()
        case "img":
            guard let k = m["k"] as? String, let url = m["url"] as? String, let comma = url.firstIndex(of: ",") else { return }
            let text = String(url[url.index(after: comma)...])
            DispatchQueue.global(qos: .userInitiated).async { [weak self] in // unpacked off to one side, so nothing waits for it
                guard let data = Data(base64Encoded: text), let image = UIImage(data: data)?.preparingForDisplay()?.cgImage else { return }
                DispatchQueue.main.async { guard let me = self, !me.isHidden else { return }; me.images[k] = image; if me.tileKey == k { me.tileKey = "" } }
            }
        case "f": UIView.performWithoutAnimation { CATransaction.begin(); CATransaction.setDisableActions(true); frame(m); CATransaction.commit() }
            for m in melts { UIView.animate(withDuration: 0.45, delay: 0, usingSpringWithDamping: 0.5, initialSpringVelocity: 0, options: [], animations: m) }
            melts = []
        case "menu": menu(m["items"] as? [[Double]] ?? [])
        case "press":
            guard let i = m["i"] as? Int, i < items.count, let on = m["on"] as? Bool else { return }
            UIView.animate(withDuration: 0.3, delay: 0, usingSpringWithDamping: 0.55, initialSpringVelocity: 0, options: [.beginFromCurrentState]) { self.items[i].transform = on ? CGAffineTransform(scaleX: 1.05, y: 1.05) : .identity }
        default: break
        }
    }

    private func begin(_ list: [String: [String: Any]]) {
        kinds = list.mapValues { k in
            func n(_ s: String) -> Double { k[s] as? Double ?? 0 }
            return Kind(w: n("w"), h: n("h"), top: n("top"), end: n("end"), lamp: Int(n("lamp")), eyes: n("eyes") > 0, big: n("big") > 0)
        }
        for c in cars.values { c.view.removeFromSuperview() }
        cars = [:]; spare = []; isHidden = false
    }

    private func end() {
        isHidden = true; images = [:]; tileKey = ""; lightKeys = lightKeys.map { _ in "" }
        for l in tiles + lights { l.contents = nil }
        for c in cars.values { c.view.removeFromSuperview() }
        for v in items { v.removeFromSuperview() }
        cars = [:]; spare = []; items = []; hud.effect = nil
    }

    private func frame(_ m: [String: Any]) {
        if let r = m["road"] as? [Any], let key = r.first as? String, let image = images[key] {
            let v = r.dropFirst().compactMap { ($0 as? NSNumber)?.doubleValue }
            if v.count == 10 {
                road.setAffineTransform(CGAffineTransform(a: v[0], b: v[1], c: v[2], d: v[3], tx: v[4], ty: v[5]))
                for (i, t) in tiles.enumerated() {
                    if tileKey != key { t.contents = image }
                    t.frame = CGRect(x: v[6], y: v[9] + v[8] * Double(i - 2) + v[8], width: v[7], height: v[8])
                }
                tileKey = key
            }
        }
        let u = m["under"] as? [[Any]] ?? []
        while lights.count < u.count { let l = CALayer(); under.addSublayer(l); lights.append(l); lightKeys.append("") }
        for (i, l) in lights.enumerated() {
            guard i < u.count, let key = u[i].first as? String, let image = images[key] else { l.isHidden = true; continue }
            let v = u[i].dropFirst().map { ($0 as? NSNumber)?.doubleValue ?? 0 }
            l.isHidden = false
            if lightKeys[i] != key { l.contents = image; lightKeys[i] = key }
            l.setAffineTransform(.identity); l.bounds = CGRect(x: 0, y: 0, width: v[2], height: v[3]); l.position = CGPoint(x: v[0], y: v[1])
            if v[4] != 0 { l.setAffineTransform(CGAffineTransform(rotationAngle: v[4])) }
            l.opacity = Float(v[5])
        }
        tick += 1
        for c in m["cars"] as? [[Any]] ?? [] {
            guard c.count == 8, let name = c[1] as? String, let kind = kinds[name] else { continue }
            let v = c.map { ($0 as? NSNumber)?.doubleValue ?? 0 }
            place(Int(v[0]), name, kind, colour: Int(v[2]), x: v[3], y: v[4], turn: v[5], state: Int(v[6]), open: v[7])
        }
        for (id, c) in cars where c.seen != tick { c.view.removeFromSuperview(); cars[id] = nil; spare.append(c) }
        if let h = m["hud"] as? [Double], h.count == 4 {
            if hud.effect == nil { hud.effect = Self.glass(.regular, -1) }
            hud.frame = CGRect(x: h[0], y: h[1], width: h[2], height: h[3]); hud.cornerConfiguration = .corners(radius: .fixed(18))
        } else if hud.effect != nil { hud.effect = nil }
    }

    private func place(_ id: Int, _ name: String, _ k: Kind, colour: Int, x: Double, y: Double, turn: Double, state: Int, open: Double) {
        let new = cars[id] == nil, c = cars[id] ?? spare.popLast() ?? Car()
        if new { cars[id] = c; c.kind = ""; c.state = -1; c.colour = -1; c.open = -1 }
        c.seen = tick
        let wrecked = state == 3
        if c.kind != name || c.state != state || c.colour != colour {
            let melting = wrecked && c.state >= 0 && c.state != 3, home = wrecked ? wrecks : traffic
            if c.view.superview !== home.contentView { home.contentView.addSubview(c.view) }
            for e in c.eyes { e.isHidden = wrecked || !k.eyes; e.backgroundColor = Self.colour(k.lamp, 1) }
            windows(c, k, hidden: wrecked)
            c.kind = name; c.colour = colour; c.state = state; c.open = -1
            // Alive: a car's shape in its own colour. Wrecked: it loses its colour and runs, so it can't be mistaken for a live one.
            let shape = {
                c.view.effect = wrecked ? Self.glass(.clear, -1) : Self.glass(.clear, state == 2 ? 0x2c2c2e : colour, k.big ? 0.66 : 0.44)
                c.view.bounds = wrecked ? CGRect(x: 0, y: 0, width: k.w * 1.18, height: k.h * 0.74) : CGRect(x: 0, y: 0, width: k.w, height: k.h)
                // in the game a car's own nose is at the high-y end, except yours
                c.view.cornerConfiguration = wrecked ? .capsule() : .uniformEdges(topRadius: .fixed(k.top), bottomRadius: .fixed(k.end))
            }
            if melting { melts.append(shape) } else { shape() }
        }
        c.view.center = CGPoint(x: x, y: y); c.view.transform = CGAffineTransform(rotationAngle: turn)
        if k.eyes, !wrecked, abs(c.open - open) > 0.02 {
            c.open = open
            let w = k.w * 0.24, h = max(1, k.w * 0.07 * (0.6 + open)), at = k.h - max(k.w * 0.16, k.end * 0.42) // slim, and wider awake the more afraid it is
            for (i, e) in c.eyes.enumerated() { e.bounds = CGRect(x: 0, y: 0, width: w, height: h); e.center = CGPoint(x: k.w * (i == 0 ? 0.27 : 0.73), y: at); e.alpha = min(1, 0.45 + open * 0.5); e.layer.cornerRadius = min(w, h) / 2 }
        }
    }

    // Dark panes set in the glass, so it reads as a car from above. The round ones (a bumper car, the sign) have none.
    private func windows(_ c: Car, _ k: Kind, hidden: Bool) {
        let none = hidden || k.h < k.w * 1.3
        for (i, p) in c.panes.enumerated() {
            p.isHidden = none || (i == 1 && k.big) // a truck has no rear window
            let far = k.big ? k.w * 0.42 : k.h * (i == 0 ? 0.33 : 0.84), h = k.big ? k.w * 0.24 : k.h * (i == 0 ? 0.17 : 0.1) // measured from its nose
            p.bounds = CGRect(x: 0, y: 0, width: k.w * (i == 0 ? 0.76 : 0.64), height: h); p.layer.cornerRadius = h * 0.42
            p.center = CGPoint(x: k.w / 2, y: k.eyes ? k.h - far : far)
        }
    }

    // One screen's glass becomes the next one's: pieces slide and stretch to where they're wanted.
    private func menu(_ list: [[Double]]) {
        while items.count < list.count { let v = UIVisualEffectView(effect: nil); v.isUserInteractionEnabled = false; if list[items.count].count == 6 { let r = list[items.count]; v.frame = CGRect(x: r[0], y: r[1], width: r[2], height: r[3]) }; menus.contentView.addSubview(v); items.append(v) }
        UIView.animate(withDuration: 0.38, delay: 0, usingSpringWithDamping: 0.82, initialSpringVelocity: 0, options: [.beginFromCurrentState]) {
            for (i, v) in self.items.enumerated() {
                guard i < list.count, list[i].count == 6 else { v.effect = nil; continue }
                let r = list[i]; v.transform = .identity
                v.frame = CGRect(x: r[0], y: r[1], width: r[2], height: r[3]); v.cornerConfiguration = .corners(radius: .fixed(r[4])); v.effect = Self.glass(.regular, Int(r[5]))
            }
        }
    }
}

// The game's page with the stage behind it.
@available(iOS 26.0, *)
final class GlassHost: UIViewController {
    fileprivate let stage = GlassStage(), game = GlassBridge()
    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .black
        stage.frame = view.bounds; stage.autoresizingMask = [.flexibleWidth, .flexibleHeight]; view.addSubview(stage)
        game.stage = stage; addChild(game)
        game.view.frame = view.bounds; game.view.autoresizingMask = [.flexibleWidth, .flexibleHeight]; view.addSubview(game.view); game.didMove(toParent: self)
    }
    override var childForStatusBarStyle: UIViewController? { game }
    override var childForStatusBarHidden: UIViewController? { game }
    override var childForHomeIndicatorAutoHidden: UIViewController? { game }
    override var childForScreenEdgesDeferringSystemGestures: UIViewController? { game }
    override var supportedInterfaceOrientations: UIInterfaceOrientationMask { game.supportedInterfaceOrientations }
}

@available(iOS 26.0, *)
final class GlassBridge: CAPBridgeViewController, WKScriptMessageHandler {
    weak var stage: GlassStage?
    private var on = false, solid: UIColor?
    override func capacitorDidLoad() {
        super.capacitorDidLoad()
        guard let c = webView?.configuration.userContentController else { return }
        c.add(Quiet(self), name: "glass")
        var js = "globalThis.wwGlass = true;"
        #if DEBUG
        js += UserDefaults.standard.string(forKey: "wwjs") ?? "" // simctl launch ... -wwjs '...': how a test sets the scene
        #endif
        c.addUserScript(WKUserScript(source: js, injectionTime: .atDocumentStart, forMainFrameOnly: true))
    }
    func userContentController(_ c: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let m = message.body as? [String: Any], let web = webView else { return }
        let kind = m["t"] as? String
        if kind == "on" || kind == "off" {
            on = kind == "on"; solid = solid ?? web.backgroundColor
            web.backgroundColor = on ? .clear : solid; web.scrollView.backgroundColor = on ? .clear : solid
        }
        if web.isOpaque == on { web.isOpaque = !on } // the bridge sets this back once the page has loaded
        stage?.take(m)
    }
    private final class Quiet: NSObject, WKScriptMessageHandler { // the page's list of listeners must not keep this alive
        weak var to: GlassBridge?
        init(_ to: GlassBridge) { self.to = to }
        func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage) { to?.userContentController(c, didReceive: m) }
    }
}
