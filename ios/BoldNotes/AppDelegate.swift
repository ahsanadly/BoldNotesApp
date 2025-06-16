import UIKit
import React
import React_RCTAppDelegate
import ReactAppDependencyProvider
import RNBootSplash
import FBSDKCoreKit
import AVFoundation
import MediaPlayer
import Firebase
import UserNotifications



@main
class AppDelegate: RCTAppDelegate, RNAppAuthAuthorizationFlowManager, UNUserNotificationCenterDelegate {
  weak var authorizationFlowManagerDelegate: RNAppAuthAuthorizationFlowManagerDelegate?

  override func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey : Any]? = nil
  ) -> Bool {
    FirebaseApp.configure() // ✅ Add this
    UNUserNotificationCenter.current().delegate = self
    ApplicationDelegate.shared.application(
      application,
      didFinishLaunchingWithOptions: launchOptions
    )

    // ✅ Audio background setup
    setupAudioSession()

    self.moduleName = "BoldNotes"
    self.dependencyProvider = RCTAppDependencyProvider()
    self.initialProps = [:]

    return super.application(application, didFinishLaunchingWithOptions: launchOptions)
  }

  override func application(_ application: UIApplication, didRegisterForRemoteNotificationsWithDeviceToken deviceToken: Data) {
    print("📦 APNs device token received")
  }

  override func applicationDidBecomeActive(_ application: UIApplication) {
    // ✅ Activate Facebook App Events
    // AppEvents.shared.activateApp()
  }

  override func sourceURL(for bridge: RCTBridge) -> URL? {
    self.bundleURL()
  }

  override func customize(_ rootView: RCTRootView!) {
    super.customize(rootView)
    RNBootSplash.initWithStoryboard("BootSplash", rootView: rootView)
  }

  override func bundleURL() -> URL? {
    #if DEBUG
    return RCTBundleURLProvider.sharedSettings().jsBundleURL(forBundleRoot: "index")
    #else
    return Bundle.main.url(forResource: "main", withExtension: "jsbundle")
    #endif
  }

  override func application(
    _ application: UIApplication,
    open url: URL,
    options: [UIApplication.OpenURLOptionsKey : Any] = [:]
  ) -> Bool {
    // ✅ Handle AppAuth
    if let delegate = authorizationFlowManagerDelegate {
      return delegate.resumeExternalUserAgentFlow(with: url)
    }

    // ✅ Handle Facebook links (optional but recommended)
    if ApplicationDelegate.shared.application(application, open: url, options: options) {
      return true
    }

    // ✅ Handle other deep links
    return RCTLinkingManager.application(application, open: url, options: options)
  }
 
  private func setupAudioSession() {
    do {
      let session = AVAudioSession.sharedInstance()
      try session.setCategory(.playAndRecord, mode: .default, options: [.allowBluetooth, .defaultToSpeaker])
      try session.setActive(true)
      print("✅ AVAudioSession is ready for background recording")
    } catch {
      print("❌ Failed to configure AVAudioSession: \(error)")
    }
  }

  func updateLockScreenRecordingInfo(title: String = "Recording in Progress", elapsed: TimeInterval = 0) {
    var nowPlayingInfo = [String: Any]()

    nowPlayingInfo[MPMediaItemPropertyTitle] = title
    nowPlayingInfo[MPNowPlayingInfoPropertyElapsedPlaybackTime] = elapsed
    nowPlayingInfo[MPNowPlayingInfoPropertyPlaybackRate] = 1.0
    nowPlayingInfo["MPNowPlayingInfoPropertyPlaybackDuration"] = 9999.0

    MPNowPlayingInfoCenter.default().nowPlayingInfo = nowPlayingInfo
  }

  var recordingTimer: Timer?
  var recordingStartTime: Date?

  func startLockScreenTimer() {
    recordingStartTime = Date()
    recordingTimer = Timer.scheduledTimer(withTimeInterval: 1.0, repeats: true) { [weak self] _ in
      guard let start = self?.recordingStartTime else { return }
      let elapsed = Date().timeIntervalSince(start)
      self?.updateLockScreenRecordingInfo(elapsed: elapsed)
    }
  }

  func stopLockScreenTimer() {
    recordingTimer?.invalidate()
    recordingTimer = nil
    MPNowPlayingInfoCenter.default().nowPlayingInfo = nil
  }
}
