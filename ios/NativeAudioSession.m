#import <React/RCTBridgeModule.h>

@interface RCT_EXTERN_MODULE(NativeAudioSession, NSObject)
RCT_EXTERN_METHOD(startSession)
RCT_EXTERN_METHOD(endSession)
RCT_EXTERN_METHOD(startLiveActivityTimer)
RCT_EXTERN_METHOD(updateLiveActivityTimer:(NSString *)recordingTime isRecording:(BOOL)isRecording)
RCT_EXTERN_METHOD(updateLiveActivityProcessing:(NSString *)processingStep progress:(NSInteger)progress)
RCT_EXTERN_METHOD(endLiveActivityTimer)
RCT_EXTERN_METHOD(forceEndAllActivities)
RCT_EXTERN_METHOD(checkAndEndRemainingActivities)
@end
