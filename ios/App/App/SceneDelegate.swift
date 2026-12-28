import UIKit
import Capacitor

/// Adds the iPhone's swipe from the left edge to go back, which web views leave off.
class MainViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(ListCloudPlugin())
        webView?.allowsBackForwardNavigationGestures = true
    }
}

class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard let windowScene = scene as? UIWindowScene else { return }

        window = UIWindow(windowScene: windowScene)
        window?.rootViewController = MainViewController()
        window?.makeKeyAndVisible()

        SceneDelegateProxy.shared.scene(scene, willConnectTo: session, options: connectionOptions)
    }

    func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
        SceneDelegateProxy.shared.scene(scene, openURLContexts: URLContexts)
    }

    func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
        SceneDelegateProxy.shared.scene(scene, continue: userActivity)
    }
}

/// Only the three explicitly opted-in lists cross the native bridge.
@objc(ListCloudPlugin)
public class ListCloudPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "ListCloudPlugin"
    public let jsName = "ListCloud"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "read", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "write", returnType: CAPPluginReturnPromise)
    ]
    private let keys = ["oe:saved", "oe:been", "oe:plans"]
    private let cloud = NSUbiquitousKeyValueStore.default

    @objc func read(_ call: CAPPluginCall) {
        guard FileManager.default.ubiquityIdentityToken != nil else {
            call.reject("Sign in to iCloud in Settings.")
            return
        }
        cloud.synchronize()
        var values: [String: Any] = [:]
        for key in keys { values[key] = cloud.string(forKey: key) }
        call.resolve(values)
    }

    @objc func write(_ call: CAPPluginCall) {
        guard FileManager.default.ubiquityIdentityToken != nil,
              let key = call.getString("key"), keys.contains(key),
              let value = call.getString("value"), value.utf8.count < 300000 else {
            call.reject("iCloud is unavailable or the list is too large.")
            return
        }
        cloud.set(value, forKey: key)
        call.resolve()
    }
}
