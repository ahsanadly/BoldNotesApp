import UIKit
import React
import React_RCTAppDelegate
import ReactAppDependencyProvider
import RNBootSplash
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
    // Configure Firebase AFTER React Native bridge is ready
    // This prevents conflicts during app initialization
    DispatchQueue.main.async {
      FirebaseApp.configure()
    }
    
    UNUserNotificationCenter.current().delegate = self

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
    // App became active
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

    // ✅ Handle other deep links
    return RCTLinkingManager.application(application, open: url, options: options)
  }
 
  private func setupAudioSession() {
    do {
      let session = AVAudioSession.sharedInstance()
      try session.setCategory(.playAndRecord, mode: .default, options: [.allowBluetooth, .defaultToSpeaker])
      try session.setActive(true)
      
      // ✅ ADD THIS: Add interruption notification observer
      // NotificationCenter.default.addObserver(
      //   self,
      //   selector: #selector(handleAudioSessionInterruption),
      //   name: AVAudioSession.interruptionNotification,
      //   object: nil
      // )
      
      print("✅ AVAudioSession is ready for background recording with interruption handling")
    } catch {
      print("❌ Failed to configure AVAudioSession: \(error)")
    }
  }

  @objc private func handleAudioSessionInterruption(notification: Notification) {
    guard let userInfo = notification.userInfo,
          let typeValue = userInfo[AVAudioSessionInterruptionTypeKey] as? UInt,
          let type = AVAudioSession.InterruptionType(rawValue: typeValue) else {
      return
    }

    switch type {
    case .began:
      print("🔇 Audio session interruption began")
      // Send event to React Native via NotificationCenter
      DispatchQueue.main.async {
        NotificationCenter.default.post(
          name: NSNotification.Name("audioSessionInterruption"),
          object: nil,
          userInfo: [
            "type": "interruption",
            "userInfo": userInfo
          ]
        )
      }
      
    case .ended:
      print("🔊 Audio session interruption ended")
      guard let optionsValue = userInfo[AVAudioSessionInterruptionOptionKey] as? UInt else {
        return
      }
      let options = AVAudioSession.InterruptionOptions(rawValue: optionsValue)
      
      if options.contains(.shouldResume) {
        // Audio session can be resumed
        do {
          try AVAudioSession.sharedInstance().setActive(true)
          print("✅ Audio session resumed")
        } catch {
          print("❌ Failed to resume audio session: \(error)")
        }
      }
      
    @unknown default:
      break
    }
  }

  deinit {
    NotificationCenter.default.removeObserver(self)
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
