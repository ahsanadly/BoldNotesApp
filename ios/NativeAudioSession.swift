import Foundation
import AVFoundation
import React

@objc(NativeAudioSession)
class NativeAudioSession: NSObject {
  var taskID: UIBackgroundTaskIdentifier = .invalid

  @objc
  func startSession() {
    DispatchQueue.global(qos: .background).async {
      do {
        let session = AVAudioSession.sharedInstance()
        try session.setCategory(.playAndRecord, options: [.mixWithOthers])
        try session.setActive(true)

        self.taskID = UIApplication.shared.beginBackgroundTask(withName: "BoldNotesAudioTask") {
          UIApplication.shared.endBackgroundTask(self.taskID)
          self.taskID = .invalid
        }

        print("✅ Background audio session + task started")
      } catch {
        print("❌ Error starting audio session: \(error)")
      }
    }
  }

  @objc
  func endSession() {
    DispatchQueue.global(qos: .background).async {
      if self.taskID != .invalid {
        UIApplication.shared.endBackgroundTask(self.taskID)
        self.taskID = .invalid
      }

      do {
        try AVAudioSession.sharedInstance().setActive(false)
        print("✅ Audio session ended")
      } catch {
        print("❌ Error ending audio session: \(error)")
      }
    }
  }

  @objc
  static func requiresMainQueueSetup() -> Bool {
    return false
  }
}