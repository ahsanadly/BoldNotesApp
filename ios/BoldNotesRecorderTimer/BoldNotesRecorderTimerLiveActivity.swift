//
//  BoldNotesRecorderTimerLiveActivity.swift
//  BoldNotesRecorderTimer
//
//  Created by Ahsan Ihsan on 18/07/2025.
//

import ActivityKit
import WidgetKit
import SwiftUI

struct BoldNotesRecorderTimerAttributes: ActivityAttributes {
    public struct ContentState: Codable, Hashable {
        // Dynamic stateful properties about your activity go here!
        var recordingTime: String
        var isRecording: Bool
    }

    // Fixed non-changing properties about your activity go here!
    var name: String
}

struct BoldNotesRecorderTimerLiveActivity: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: BoldNotesRecorderTimerAttributes.self) { context in
            // Lock screen/banner UI goes here
            HStack(spacing: 12) {
                // Recording icon
                Image(systemName: "mic.fill")
                    .foregroundColor(.red)
                    .font(.system(size: 20, weight: .semibold))
                
                VStack(alignment: .leading, spacing: 4) {
                    Text("Recording...")
                        .font(.system(size: 14, weight: .medium))
                        .foregroundColor(.secondary)
                    
                    Text(context.state.recordingTime)
                        .font(.system(size: 24, weight: .bold, design: .monospaced))
                        .foregroundColor(.primary)
                }
                
                Spacer()
                
                // Pulsing recording indicator
                Circle()
                    .fill(Color.red)
                    .frame(width: 8, height: 8)
                    .scaleEffect(context.state.isRecording ? 1.2 : 0.8)
                    .animation(.easeInOut(duration: 1).repeatForever(autoreverses: true), value: context.state.isRecording)
            }
            .padding(.horizontal, 20)
            .padding(.vertical, 16)
            .activityBackgroundTint(Color(.systemBackground))
            .activitySystemActionForegroundColor(Color.primary)

        } dynamicIsland: { context in
            DynamicIsland {
                // Expanded UI goes here
                DynamicIslandExpandedRegion(.leading) {
                    HStack(spacing: 8) {
                        Image(systemName: "mic.fill")
                            .foregroundColor(.red)
                            .font(.system(size: 16, weight: .semibold))
                        
                        Text("Recording")
                            .font(.system(size: 14, weight: .medium))
                            .foregroundColor(.secondary)
                    }
                }
                
                DynamicIslandExpandedRegion(.trailing) {
                    // Pulsing recording indicator
                    Circle()
                        .fill(Color.red)
                        .frame(width: 6, height: 6)
                        .scaleEffect(context.state.isRecording ? 1.2 : 0.8)
                        .animation(.easeInOut(duration: 1).repeatForever(autoreverses: true), value: context.state.isRecording)
                }
                
                DynamicIslandExpandedRegion(.center) {
                    Text(context.state.recordingTime)
                        .font(.system(size: 28, weight: .bold, design: .monospaced))
                        .foregroundColor(.primary)
                }
                
                DynamicIslandExpandedRegion(.bottom) {
                    Text("Bold Notes - AI")
                        .font(.system(size: 12, weight: .medium))
                        .foregroundColor(.secondary)
                }
            } compactLeading: {
                Image(systemName: "mic.fill")
                    .foregroundColor(.red)
                    .font(.system(size: 14, weight: .semibold))
            } compactTrailing: {
                Text(context.state.recordingTime)
                    .font(.system(size: 12, weight: .bold, design: .monospaced))
                    .foregroundColor(.primary)
            } minimal: {
                Image(systemName: "mic.fill")
                    .foregroundColor(.red)
                    .font(.system(size: 12, weight: .semibold))
            }
            .widgetURL(URL(string: "boldnotes://recording"))
            .keylineTint(Color.red)
        }
    }
}

extension BoldNotesRecorderTimerAttributes {
    fileprivate static var preview: BoldNotesRecorderTimerAttributes {
        BoldNotesRecorderTimerAttributes(name: "Bold Notes Recorder")
    }
}

extension BoldNotesRecorderTimerAttributes.ContentState {
    fileprivate static var recording: BoldNotesRecorderTimerAttributes.ContentState {
        BoldNotesRecorderTimerAttributes.ContentState(recordingTime: "00:15.32", isRecording: true)
     }
     
     fileprivate static var paused: BoldNotesRecorderTimerAttributes.ContentState {
         BoldNotesRecorderTimerAttributes.ContentState(recordingTime: "02:45.18", isRecording: false)
     }
}

#Preview("Notification", as: .content, using: BoldNotesRecorderTimerAttributes.preview) {
   BoldNotesRecorderTimerLiveActivity()
} contentStates: {
    BoldNotesRecorderTimerAttributes.ContentState.recording
    BoldNotesRecorderTimerAttributes.ContentState.paused
}
