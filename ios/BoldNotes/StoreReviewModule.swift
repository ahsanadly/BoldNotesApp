import StoreKit
import UIKit

@objc(StoreReviewModule)
class StoreReviewModule: NSObject {
  @objc
  func requestReview() {
    DispatchQueue.main.async {
      if let scene = UIApplication.shared.connectedScenes.first as? UIWindowScene {
        SKStoreReviewController.requestReview(in: scene)
      }
    }
  }
} 