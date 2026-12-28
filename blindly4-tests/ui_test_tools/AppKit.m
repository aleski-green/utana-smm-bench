// Small C ABI for AppKit. The Haskell process owns the main thread.
#import <AppKit/AppKit.h>

static NSPanel *panel;
static NSScrollView *scroll;
static NSView *canvas;
static NSInteger clicked;

@interface Canvas : NSView
@end
@implementation Canvas
- (BOOL)isFlipped { return YES; }
- (BOOL)mouseDownCanMoveWindow { return YES; }
- (void)clicked:(NSButton *)sender { clicked = sender.tag; }
@end

@interface Panel : NSPanel
@end
@implementation Panel
- (BOOL)canBecomeKey { return NO; }
- (BOOL)canBecomeMain { return NO; }
@end

void panelOpen(const char *title, int width) {
    @autoreleasepool {
        [NSApplication.sharedApplication setActivationPolicy:NSApplicationActivationPolicyAccessory];
        [NSApp finishLaunching];
        NSRect screen = NSScreen.mainScreen.visibleFrame;
        NSRect frame = NSMakeRect(NSMaxX(screen)-width-16, NSMaxY(screen)-54, width, 38);
        panel = [[Panel alloc] initWithContentRect:frame styleMask:NSWindowStyleMaskNonactivatingPanel
                                          backing:NSBackingStoreBuffered defer:NO];
        panel.title = @(title);
        panel.floatingPanel = YES;
        panel.level = NSFloatingWindowLevel;
        panel.hidesOnDeactivate = NO;
        panel.movableByWindowBackground = YES;
        panel.collectionBehavior = NSWindowCollectionBehaviorCanJoinAllSpaces |
            NSWindowCollectionBehaviorFullScreenAuxiliary | NSWindowCollectionBehaviorIgnoresCycle;
        panel.opaque = NO;
        panel.backgroundColor = NSColor.clearColor;
        panel.hasShadow = YES;
        panel.contentView = [Canvas new];
        panel.contentView.wantsLayer = YES;
        panel.contentView.layer.cornerRadius = 13;
        panel.contentView.layer.masksToBounds = YES;
        panel.contentView.layer.backgroundColor = NSColor.windowBackgroundColor.CGColor;
        scroll = [NSScrollView new];
        scroll.drawsBackground = NO;
        scroll.hasVerticalScroller = YES;
        scroll.autohidesScrollers = YES;
        scroll.documentView = [Canvas new];
    }
}

void panelBegin(int height) {
    @autoreleasepool {
        NSRect frame = panel.frame;
        frame.origin.y = MAX(NSMaxY(frame)-height, NSMinY(panel.screen.visibleFrame));
        frame.size.height = height;
        [panel setFrame:frame display:NO];
        canvas = panel.contentView;
        canvas.subviews = @[];
        scroll.documentView.subviews = @[];
    }
}

void panelList(int y, int visible, int total, int focus, int rowHeight) {
    @autoreleasepool {
        scroll.frame = NSMakeRect(0, y, NSWidth(canvas.frame), visible);
        [canvas addSubview:scroll];
        canvas = scroll.documentView;
        canvas.frame = NSMakeRect(0, 0, scroll.contentSize.width, total);
        if (focus >= 0) [canvas scrollRectToVisible:NSMakeRect(0, focus, 1, rowHeight)];
    }
}

void panelLabel(const char *text, const char *hint, const char *color, int x, int y, int width, int size) {
    @autoreleasepool {
        NSTextField *field = [NSTextField labelWithString:@(text)];
        field.frame = NSMakeRect(x, y, width, 20);
        field.font = [NSFont systemFontOfSize:size weight:size > 12 ? NSFontWeightSemibold : NSFontWeightRegular];
        field.toolTip = *hint ? @(hint) : nil;
        field.lineBreakMode = NSLineBreakByTruncatingTail;
        field.textColor = [NSColor valueForKey:@(color)];
        [canvas addSubview:field];
    }
}

void panelButton(const char *label, int tag, int x, int y, int width, int enabled) {
    @autoreleasepool {
        NSButton *button = [NSButton buttonWithTitle:@(label) target:canvas action:@selector(clicked:)];
        button.bezelStyle = NSBezelStyleRounded;
        button.frame = NSMakeRect(x, y, width, 32);
        button.tag = tag;
        button.enabled = enabled;
        [canvas addSubview:button];
    }
}

void panelShow(void) {
    @autoreleasepool {
        if (!panel.visible) [panel orderFrontRegardless];
        [panel displayIfNeeded];
    }
}

int panelEvent(void) {
    @autoreleasepool {
        NSEvent *event = [NSApp nextEventMatchingMask:NSEventMaskAny
            untilDate:[NSDate dateWithTimeIntervalSinceNow:0.05] inMode:NSDefaultRunLoopMode dequeue:YES];
        if (event) [NSApp sendEvent:event];
        [NSApp updateWindows];
        int result = (int)clicked;
        clicked = 0;
        return result;
    }
}
