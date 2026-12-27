#import "Finger.h"
#import <dlfcn.h>
#import <mach/mach_time.h>
#import <objc/message.h>

typedef struct __IOHIDEvent *IOHIDEventRef;
typedef IOHIDEventRef (*MakeHand)(CFAllocatorRef, uint64_t, uint32_t, uint32_t, uint32_t, uint32_t, uint32_t, double, double, double, double, double, Boolean, Boolean, uint32_t);
typedef IOHIDEventRef (*MakeFinger)(CFAllocatorRef, uint64_t, uint32_t, uint32_t, uint32_t, double, double, double, double, double, double, double, double, double, double, Boolean, Boolean, uint32_t);
typedef void (*Append)(IOHIDEventRef, IOHIDEventRef, uint32_t);
typedef void (*SetInt)(IOHIDEventRef, uint32_t, int);

@interface UITouch (Own)
- (void)setWindow:(UIWindow *)window;
- (void)setTapCount:(NSUInteger)count;
- (void)_setLocationInWindow:(CGPoint)point resetPrevious:(BOOL)reset;
- (void)setView:(UIView *)view;
- (void)setPhase:(UITouchPhase)phase;
- (void)_setIsFirstTouchForView:(BOOL)first;
- (void)setIsTap:(BOOL)tap;
- (void)setTimestamp:(NSTimeInterval)time;
- (void)setGestureView:(UIView *)view;
- (void)_setHidEvent:(IOHIDEventRef)event;
@end
@interface UIApplication (Own)
- (UIEvent *)_touchesEvent;
@end
@interface UIEvent (Own)
- (void)_addTouch:(UITouch *)touch forDelayedDelivery:(BOOL)delayed;
- (void)_clearTouches;
- (void)_setHIDEvent:(IOHIDEventRef)event;
- (void)_setTimestamp:(NSTimeInterval)time;
@end

@implementation Finger { UITouch *_touch; }

- (IOHIDEventRef)eventAt:(CGPoint)point phase:(UITouchPhase)phase {
    static MakeHand hand; static MakeFinger finger; static Append append; static SetInt setInt;
    static dispatch_once_t once;
    dispatch_once(&once, ^{
        void *kit = dlopen("/System/Library/Frameworks/IOKit.framework/IOKit", RTLD_NOW);
        hand = dlsym(kit, "IOHIDEventCreateDigitizerEvent");
        finger = dlsym(kit, "IOHIDEventCreateDigitizerFingerEventWithQuality");
        append = dlsym(kit, "IOHIDEventAppendEvent");
        setInt = dlsym(kit, "IOHIDEventSetIntegerValue");
    });
    uint64_t now = mach_absolute_time();
    IOHIDEventRef whole = hand(kCFAllocatorDefault, now, 3, 0, 0, 1 << 1, 0, 0, 0, 0, 0, 0, 0, 1, 0);
    setInt(whole, (11 << 16) + 25, 1);
    uint32_t mask = phase == UITouchPhaseMoved ? (1 << 2) : (1 << 0) | (1 << 1);
    BOOL down = phase != UITouchPhaseEnded;
    IOHIDEventRef one = finger(kCFAllocatorDefault, now, 1, 2, mask, point.x, point.y, 0, 0, 0, 5, 5, 1, 1, 1, down, down, 0);
    append(whole, one, 0);
    CFRelease(one);
    return whole;
}

- (void)send:(CGPoint)point phase:(UITouchPhase)phase {
    UIEvent *event = [UIApplication.sharedApplication _touchesEvent];
    [event _clearTouches];
    [_touch setTimestamp:NSProcessInfo.processInfo.systemUptime];
    [_touch setPhase:phase];
    IOHIDEventRef told = [self eventAt:point phase:phase];
    [_touch _setHidEvent:told];
    [event _setHIDEvent:told];
    [event _addTouch:_touch forDelayedDelivery:NO];
    [UIApplication.sharedApplication sendEvent:event];
    CFRelease(told);
}

- (void)press:(CGPoint)point in:(UIWindow *)window {
    _touch = [UITouch new];
    [_touch setWindow:window];
    [_touch setTapCount:1];
    [_touch _setLocationInWindow:point resetPrevious:YES];
    UIView *hit = [window hitTest:point withEvent:nil];
    [_touch setView:hit];
    [_touch _setIsFirstTouchForView:YES];
    if ([_touch respondsToSelector:@selector(setGestureView:)]) [_touch setGestureView:hit];
    [self send:point phase:UITouchPhaseBegan];
}

- (void)move:(CGPoint)point {
    [_touch _setLocationInWindow:point resetPrevious:NO];
    [self send:point phase:UITouchPhaseMoved];
}

- (void)lift:(CGPoint)point {
    [_touch _setLocationInWindow:point resetPrevious:NO];
    [self send:point phase:UITouchPhaseEnded];
}
@end
