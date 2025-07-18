import Foundation
import AVFoundation
import React
import ActivityKit

@objc(NativeAudioSession)
class NativeAudioSession: NSObject {
  var taskID: UIBackgroundTaskIdentifier = .invalid
  var currentActivity: Activity<BoldNotesRecorderTimerAttributes>?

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
  func startLiveActivityTimer() {
    do {
      if #available(iOS 16.1, *){
        let boldNotesAttributes = BoldNotesRecorderTimerAttributes(name: "Bold Notes Recorder")
        let boldNotesContentState = BoldNotesRecorderTimerAttributes.ContentState(recordingTime: "00:00.00", isRecording: true)
        let activity = try Activity<BoldNotesRecorderTimerAttributes>.request(attributes: boldNotesAttributes, contentState: boldNotesContentState, pushType: nil)
        
        self.currentActivity = activity
        print("✅ Live Activity started successfully")
      }else{
        print("❌ Live Activity is not supported on this iOS version")
      }
    }catch(let error){
      print("❌ Error starting Live Activity: \(error)")
    }
  }
  
  @objc
  func updateLiveActivityTimer(_ recordingTime: String, isRecording: Bool) {
    guard let activity = currentActivity else {
      print("❌ No active Live Activity to update")
      return
    }
    
    Task {
      do {
        let newContentState = BoldNotesRecorderTimerAttributes.ContentState(recordingTime: recordingTime, isRecording: isRecording)
        await activity.update(using: newContentState)
        print("✅ Live Activity timer updated: \(recordingTime)")
      } catch {
        print("❌ Error updating Live Activity: \(error)")
      }
    }
  }
  
  @objc
  func endLiveActivityTimer() {
    print("🔄 Attempting to end Live Activity...")
    
    // End current activity immediately with better error handling
    if let activity = currentActivity {
      print("📱 Found current activity, ending it...")
      Task {
        do {
          // Use a final state update before ending
          let finalState = BoldNotesRecorderTimerAttributes.ContentState(recordingTime: "Recording Complete", isRecording: false)
          await activity.update(using: finalState)
          
          // Wait a moment for the update to process
          try await Task.sleep(nanoseconds: 100_000_000) // 0.1 seconds
          
          await activity.end()
          print("✅ Current Live Activity ended successfully")
        } catch {
          print("❌ Error ending current Live Activity: \(error)")
        }
      }
      currentActivity = nil
    } else {
      print("⚠️ No current activity found")
    }
    
    // Also end any other activities that might be running
    Task {
      do {
        let allActivities = Activity<BoldNotesRecorderTimerAttributes>.activities
        print("🔍 Found \(allActivities.count) total activities")
        
        for activity in allActivities {
          // Update to final state before ending
          let finalState = BoldNotesRecorderTimerAttributes.ContentState(recordingTime: "Recording Complete", isRecording: false)
          await activity.update(using: finalState)
          
          // Wait a moment for the update to process
          try await Task.sleep(nanoseconds: 100_000_000) // 0.1 seconds
          
          await activity.end()
          print("✅ Ended activity: \(activity.id)")
        }
        print("✅ All Live Activities ended successfully")
      } catch {
        print("❌ Error ending all Live Activities: \(error)")
      }
    }
  }

  @objc
  func forceEndAllActivities() {
    print("🚨 Force ending all Live Activities...")
    
    // Force end all activities with proper state updates
    let allActivities = Activity<BoldNotesRecorderTimerAttributes>.activities
    print("🔍 Force ending \(allActivities.count) activities")
    
    for activity in allActivities {
      Task {
        do {
          // Update to final state before ending
          let finalState = BoldNotesRecorderTimerAttributes.ContentState(recordingTime: "Recording Complete", isRecording: false)
          await activity.update(using: finalState)
          
          // Wait a moment for the update to process
          try await Task.sleep(nanoseconds: 200_000_000) // 0.2 seconds
          
          await activity.end()
          print("✅ Force ended activity: \(activity.id)")
        } catch {
          print("❌ Error force ending activity: \(error)")
        }
      }
    }
    
    // Clear current activity
    currentActivity = nil
    print("✅ Force end completed")
  }
  
  @objc
  func checkAndEndRemainingActivities() {
    Task {
      let remainingActivities = Activity<BoldNotesRecorderTimerAttributes>.activities
      if !remainingActivities.isEmpty {
        print("🔍 Found \(remainingActivities.count) remaining activities, ending them...")
        for activity in remainingActivities {
          do {
            await activity.end()
            print("✅ Ended remaining activity: \(activity.id)")
          } catch {
            print("❌ Error ending remaining activity: \(error)")
          }
        }
      } else {
        print("✅ No remaining activities found")
      }
    }
  }

  @objc
  func pauseRecordingFromLiveActivity() {
    print("🔄 Pausing recording from Live Activity...")
    
    // Send notification to React Native to pause recording
    DispatchQueue.main.async {
      NotificationCenter.default.post(
        name: NSNotification.Name("pauseRecordingFromLiveActivity"),
        object: nil,
        userInfo: [:]
      )
    }
  }

  @objc
  static func requiresMainQueueSetup() -> Bool {
    return false
  }
}
