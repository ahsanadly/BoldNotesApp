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
                // Logo on the left
                Image("Logo") // Make sure this image is added to your widget bundle
                    .resizable()
                    .aspectRatio(contentMode: .fit)
                    .frame(width: 32, height: 32) // Increased from 24x24
                
                VStack(alignment: .leading, spacing: 4) {
                    Text(context.state.isRecording ? "Recording..." : "Paused")
                        .font(.system(size: 14, weight: .medium))
                        .foregroundColor(.white)
                    
                    Text(context.state.recordingTime)
                        .font(.system(size: 24, weight: .bold, design: .monospaced))
                        .foregroundColor(.white)
                }
                
                Spacer()
                
                // Pulsing recording indicator
                Circle()
                    .fill(Color.white)
                    .frame(width: 8, height: 8)
                    .scaleEffect(context.state.isRecording ? 1.2 : 0.8)
                    .animation(.easeInOut(duration: 1).repeatForever(autoreverses: true), value: context.state.isRecording)
                
                // Done button - only show when recording is active
                if context.state.isRecording {
                    Button(action: {
                        print("🔄 'Done' button tapped in Live Activity!")
                        // This will trigger the URL scheme
                    }) {
                        Text("Pause")
                            .font(.system(size: 14, weight: .semibold))
                            .foregroundColor(Color(red: 0.20, green: 0.80, blue: 0.46)) // #34CB76
                            .padding(.horizontal, 12)
                            .padding(.vertical, 6)
                            .background(Color.white)
                            .cornerRadius(8)
                    }
                    .buttonStyle(PlainButtonStyle())
                }
            }
            .padding(.horizontal, 20)
            .padding(.vertical, 16)
            .activityBackgroundTint(Color(red: 0.20, green: 0.80, blue: 0.46)) // #34CB76
            .activitySystemActionForegroundColor(Color.white)
            .widgetURL(URL(string: "boldnotes://done"))

        } dynamicIsland: { context in
            DynamicIsland {
                // Expanded UI goes here
                DynamicIslandExpandedRegion(.leading) {
                    HStack(spacing: 8) {
                        // Logo
                        Image("Logo")
                            .resizable()
                            .aspectRatio(contentMode: .fit)
                            .frame(width: 20, height: 20) // Increased from 16x16
                        
                        Text(context.state.isRecording ? "Recording" : "Paused")
                            .font(.system(size: 14, weight: .medium))
                            .foregroundColor(.white)
                    }
                }
                
                DynamicIslandExpandedRegion(.trailing) {
                    // Pulsing recording indicator
                    Circle()
                        .fill(Color.white)
                        .frame(width: 6, height: 6)
                        .scaleEffect(context.state.isRecording ? 1.2 : 0.8)
                        .animation(.easeInOut(duration: 1).repeatForever(autoreverses: true), value: context.state.isRecording)
                }
                
                DynamicIslandExpandedRegion(.center) {
                    Text(context.state.recordingTime)
                        .font(.system(size: 28, weight: .bold, design: .monospaced))
                        .foregroundColor(.white)
                }
                
                DynamicIslandExpandedRegion(.bottom) {
                    HStack {
                        Text("Bold Notes - AI")
                            .font(.system(size: 12, weight: .medium))
                            .foregroundColor(.white.opacity(0.8))
                        
                        Spacer()
                        
                        // Done button for expanded view - only show when recording is active
                        if context.state.isRecording {
                            Button(action: {
                                print("🔄 'Done' button tapped in Dynamic Island!")
                                // This will trigger the URL scheme
                            }) {
                                Text("Pause")
                                    .font(.system(size: 12, weight: .semibold))
                                    .foregroundColor(Color(red: 0.20, green: 0.80, blue: 0.46)) // #34CB76
                                    .padding(.horizontal, 8)
                                    .padding(.vertical, 4)
                                    .background(Color.white)
                                    .cornerRadius(6)
                            }
                            .buttonStyle(PlainButtonStyle())
                        }
                    }
                }
            } compactLeading: {
                Image("Logo")
                    .resizable()
                    .aspectRatio(contentMode: .fit)
                    .frame(width: 18, height: 18) // Increased from 14x14
            } compactTrailing: {
                Text(context.state.recordingTime)
                    .font(.system(size: 12, weight: .bold, design: .monospaced))
                    .foregroundColor(.white)
            } minimal: {
                Image("Logo")
                    .resizable()
                    .aspectRatio(contentMode: .fit)
                    .frame(width: 16, height: 16) // Increased from 12x12
            }
            .widgetURL(URL(string: "boldnotes://done"))
            .keylineTint(Color(red: 0.20, green: 0.80, blue: 0.46)) // #34CB76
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
