import Foundation
import AVFoundation
import React
import ActivityKit

// Note: BoldNotesRecorderTimerAttributes should be accessible from the main app target
// If you get compilation errors, ensure the Live Activity extension target is properly linked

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
        // Only clean up if we have a current activity
        if let currentActivity = currentActivity {
          print("🔍 Found current activity, cleaning up before starting new one...")
          self.currentActivity = nil
          
          // End the current activity in background
          Task {
            do {
              let finalState = BoldNotesRecorderTimerAttributes.ContentState(recordingTime: "Recording Complete", isRecording: false)
              await currentActivity.update(using: finalState)
              await currentActivity.end(ActivityContent(state: finalState, staleDate: nil), dismissalPolicy: .immediate)
              print("✅ Current activity ended successfully")
            } catch {
              print("❌ Error ending current activity: \(error)")
            }
          }
          
          // Wait a moment before creating new activity
          DispatchQueue.main.asyncAfter(deadline: .now() + 0.2) {
            self.createNewActivity()
          }
        } else {
          // No current activity, create new one immediately
          createNewActivity()
        }
      } else {
        print("❌ Live Activity is not supported on this iOS version")
      }
    } catch(let error) {
      print("❌ Error starting Live Activity: \(error)")
    }
  }
  
  // Helper method to create new activity
  private func createNewActivity() {
    do {
      let boldNotesAttributes = BoldNotesRecorderTimerAttributes(name: "Bold Notes Recorder")
      let boldNotesContentState = BoldNotesRecorderTimerAttributes.ContentState(recordingTime: "00:00.00", isRecording: true)
      let activity = try Activity<BoldNotesRecorderTimerAttributes>.request(attributes: boldNotesAttributes, contentState: boldNotesContentState, pushType: nil)
      
      self.currentActivity = activity
      print("✅ Live Activity started successfully")
    } catch(let error) {
      print("❌ Error creating new Live Activity: \(error)")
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
  func updateLiveActivityProcessing(_ processingStep: String, progress: Int) {
    guard let activity = currentActivity else {
      print("❌ No active Live Activity to update")
      return
    }
    
    Task {
      do {
        let newContentState = BoldNotesRecorderTimerAttributes.ContentState(recordingTime: processingStep, isRecording: false)
        await activity.update(using: newContentState)
        print("✅ Live Activity processing updated: \(processingStep)")
      } catch {
        print("❌ Error updating Live Activity processing: \(error)")
      }
    }
  }
  
  @objc
  func endLiveActivityTimer() {
    print("🔄 Attempting to end Live Activity...")
    
    // Clear current activity reference first
    currentActivity = nil
    
    // End all activities in a single task to avoid race conditions
    Task {
      await self.endAllActivities()
    }
  }

  @objc
  func forceEndAllActivities() {
    print("🚨 Force ending all Live Activities...")
    
    // Clear current activity reference first
    currentActivity = nil
    
    // End all activities in a single task
    Task {
      await self.endAllActivities()
    }
  }
  
  @objc
  func checkAndEndRemainingActivities() {
    Task {
      await self.endAllActivities()
    }
  }
  
  // Private helper method to end all activities consistently
  private func endAllActivities() async {
    do {
      let allActivities = Activity<BoldNotesRecorderTimerAttributes>.activities
      print("🔍 Found \(allActivities.count) activities to end")
      
      if allActivities.isEmpty {
        print("✅ No activities found to end")
        return
      }
      
      for activity in allActivities {
        do {
          // Update to final state before ending
          let finalState = BoldNotesRecorderTimerAttributes.ContentState(recordingTime: "Recording Complete", isRecording: false)
          await activity.update(using: finalState)
          
          // End immediately with dismissal policy - wrap in ActivityContent
          await activity.end(ActivityContent(state: finalState, staleDate: nil), dismissalPolicy: .immediate)
          print("✅ Ended activity: \(activity.id)")
        } catch {
          print("❌ Error ending activity \(activity.id): \(error)")
        }
      }
      
      print("✅ All Live Activities ended successfully")
    } catch {
      print("❌ Error in endAllActivities: \(error)")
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
