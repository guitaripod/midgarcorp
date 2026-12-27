#import <UIKit/UIKit.h>
/// One finger on the screen of this app, for a scroll view to take for a real one.
@interface Finger : NSObject
- (void)press:(CGPoint)point in:(UIWindow *)window;
- (void)move:(CGPoint)point;
- (void)lift:(CGPoint)point;
@end
