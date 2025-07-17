//
//  BoldNotesRecorderTimerBundle.swift
//  BoldNotesRecorderTimer
//
//  Created by Ahsan Ihsan on 18/07/2025.
//

import WidgetKit
import SwiftUI

@main
struct BoldNotesRecorderTimerBundle: WidgetBundle {
    var body: some Widget {
        BoldNotesRecorderTimer()
        BoldNotesRecorderTimerControl()
        BoldNotesRecorderTimerLiveActivity()
    }
}
