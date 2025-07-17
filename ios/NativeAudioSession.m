#import <React/RCTBridgeModule.h>

@interface RCT_EXTERN_MODULE(NativeAudioSession, NSObject)
RCT_EXTERN_METHOD(startSession)
RCT_EXTERN_METHOD(endSession)
RCT_EXTERN_METHOD(startLiveActivityTimer)
RCT_EXTERN_METHOD(endLiveActivityTimer)
@end
