import SwiftUI
import Capacitor

public struct CapacitorView: UIViewControllerRepresentable {
    public func makeUIViewController(context: Context) -> UIViewController {
        if #available(iOS 26.0, *) { return GlassHost() } // the same page, with real glass behind it for the Liquid look
        return CAPBridgeViewController()
    }

    public func updateUIViewController(_ vc: UIViewController, context: Context) {}
}
