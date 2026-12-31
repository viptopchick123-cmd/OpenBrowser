#import <UIKit/UIKit.h>
#import <WebKit/WebKit.h>

static UIColor *RGB(uint32_t hex) {
    return [UIColor colorWithRed:((hex >> 16) & 0xFF) / 255.0
                           green:((hex >> 8) & 0xFF) / 255.0
                            blue:(hex & 0xFF) / 255.0
                           alpha:1.0];
}

#define C_BG     RGB(0x0B0D12)
#define C_BAR    RGB(0x121521)
#define C_FIELD  RGB(0x1D2233)
#define C_CARD   RGB(0x161A27)
#define C_TEXT   RGB(0xF2F4FF)
#define C_MUTED  RGB(0x9AA3C0)
#define C_ACCENT RGB(0x8F7BFF)

/* ------------------------------------------------------------------ */
/* Quick link tile                                                     */
/* ------------------------------------------------------------------ */

@interface QuickLinkButton : UIControl
@property (nonatomic, copy) NSString *linkURL;
- (instancetype)initWithTitle:(NSString *)title
                        badge:(NSString *)badge
                        color:(UIColor *)color
                          url:(NSString *)url;
@end

@implementation QuickLinkButton

- (instancetype)initWithTitle:(NSString *)title
                        badge:(NSString *)badge
                        color:(UIColor *)color
                          url:(NSString *)url {
    self = [super initWithFrame:CGRectZero];
    if (self) {
        _linkURL = [url copy];
        self.translatesAutoresizingMaskIntoConstraints = NO;

        UILabel *circle = [UILabel new];
        circle.text = badge;
        circle.textColor = [UIColor whiteColor];
        circle.font = [UIFont systemFontOfSize:(badge.length > 1 ? 15 : 19) weight:UIFontWeightBold];
        circle.textAlignment = NSTextAlignmentCenter;
        circle.backgroundColor = color;
        circle.layer.cornerRadius = 25;
        circle.layer.masksToBounds = YES;
        circle.translatesAutoresizingMaskIntoConstraints = NO;
        [NSLayoutConstraint activateConstraints:@[
            [circle.widthAnchor constraintEqualToConstant:50],
            [circle.heightAnchor constraintEqualToConstant:50],
        ]];

        UILabel *caption = [UILabel new];
        caption.text = title;
        caption.textColor = C_MUTED;
        caption.font = [UIFont systemFontOfSize:12 weight:UIFontWeightMedium];
        caption.textAlignment = NSTextAlignmentCenter;
        caption.lineBreakMode = NSLineBreakByTruncatingTail;

        UIStackView *stack = [[UIStackView alloc] initWithArrangedSubviews:@[circle, caption]];
        stack.axis = UILayoutConstraintAxisVertical;
        stack.alignment = UIStackViewAlignmentCenter;
        stack.spacing = 6;
        stack.translatesAutoresizingMaskIntoConstraints = NO;
        stack.userInteractionEnabled = NO;
        [self addSubview:stack];

        [NSLayoutConstraint activateConstraints:@[
            [self.heightAnchor constraintEqualToConstant:82],
            [stack.topAnchor constraintEqualToAnchor:self.topAnchor],
            [stack.centerXAnchor constraintEqualToAnchor:self.centerXAnchor],
            [stack.leadingAnchor constraintGreaterThanOrEqualToAnchor:self.leadingAnchor],
            [stack.trailingAnchor constraintLessThanOrEqualToAnchor:self.trailingAnchor],
        ]];
    }
    return self;
}

- (void)setHighlighted:(BOOL)highlighted {
    [super setHighlighted:highlighted];
    self.alpha = highlighted ? 0.55 : 1.0;
}

@end

/* ------------------------------------------------------------------ */
/* Browser view controller                                             */
/* ------------------------------------------------------------------ */

@interface BrowserViewController : UIViewController <WKNavigationDelegate, WKUIDelegate, WKDownloadDelegate, UIDocumentPickerDelegate, UITextFieldDelegate>
@end

@implementation BrowserViewController {
    NSArray<NSDictionary *> *_engines;
    NSMutableArray<NSString *> *_tabURLs;
    NSMutableArray<NSString *> *_tabTitles;
    NSInteger _activeTab;
    BOOL _newTabVisible;
    BOOL _leftOpen;
    BOOL _rightOpen;

    WKWebView *_webView;
    UIProgressView *_progressView;
    UIView *_topBar;
    UIView *_bottomBar;
    UITextField *_omnibox;
    UIScrollView *_newTabOverlay;
    UITextField *_ntSearch;
    UIButton *_backButton;
    UIButton *_forwardButton;
    UILabel *_tabsCountLabel;
    UIControl *_scrim;
    UIView *_leftDrawer;
    UIView *_rightDrawer;
    UIStackView *_tabsStack;

    NSURL *_downloadTempURL;
    NSString *_downloadName;
}

- (void)dealloc {
    [_webView removeObserver:self forKeyPath:@"estimatedProgress"];
}

- (CGFloat)drawerWidth {
    return MIN(320.0, UIScreen.mainScreen.bounds.size.width * 0.84);
}

- (UIStatusBarStyle)preferredStatusBarStyle {
    return UIStatusBarStyleLightContent;
}

- (void)viewDidLoad {
    [super viewDidLoad];
    self.view.backgroundColor = C_BG;
    _engines = @[
        @{@"key": @"google", @"label": @"Google", @"url": @"https://www.google.com/search?q="},
        @{@"key": @"yandex", @"label": @"Яндекс", @"url": @"https://yandex.ru/search/?text="},
        @{@"key": @"duckduckgo", @"label": @"DuckDuckGo", @"url": @"https://duckduckgo.com/?q="},
        @{@"key": @"bing", @"label": @"Bing", @"url": @"https://www.bing.com/search?q="},
    ];
    _tabURLs = [NSMutableArray arrayWithObject:@""];
    _tabTitles = [NSMutableArray arrayWithObject:@"Новая вкладка"];
    _activeTab = 0;
    _newTabVisible = YES;

    [self buildWebView];
    [self buildTopBar];
    [self buildBottomBar];
    [self buildNewTabOverlay];
    [self buildScrimAndDrawers];
    [self activateMainConstraints];
    [self showNewTab];
    [self updateNavButtons];
}

/* MARK: - WebView */

- (void)buildWebView {
    WKWebViewConfiguration *config = [WKWebViewConfiguration new];
    config.websiteDataStore = [WKWebsiteDataStore defaultDataStore];
    config.defaultWebpagePreferences.allowsContentJavaScript = YES;

    WKWebView *wv = [[WKWebView alloc] initWithFrame:CGRectZero configuration:config];
    wv.translatesAutoresizingMaskIntoConstraints = NO;
    wv.navigationDelegate = self;
    wv.UIDelegate = self;
    wv.allowsBackForwardNavigationGestures = YES;
    wv.opaque = NO;
    wv.backgroundColor = C_BG;
    wv.scrollView.backgroundColor = C_BG;
    wv.scrollView.keyboardDismissMode = UIScrollViewKeyboardDismissModeOnDrag;
    [self.view addSubview:wv];
    _webView = wv;
    [wv addObserver:self forKeyPath:@"estimatedProgress" options:NSKeyValueObservingOptionNew context:NULL];

    UIProgressView *pv = [[UIProgressView alloc] initWithProgressViewStyle:UIProgressViewStyleBar];
    pv.translatesAutoresizingMaskIntoConstraints = NO;
    pv.progressTintColor = C_ACCENT;
    pv.trackTintColor = [UIColor clearColor];
    pv.hidden = YES;
    [self.view addSubview:pv];
    _progressView = pv;
}

- (void)observeValueForKeyPath:(NSString *)keyPath
                      ofObject:(id)object
                        change:(NSDictionary *)change
                       context:(void *)context {
    if ([keyPath isEqualToString:@"estimatedProgress"]) {
        float value = (float)_webView.estimatedProgress;
        __weak typeof(self) weakSelf = self;
        dispatch_async(dispatch_get_main_queue(), ^{
            BrowserViewController *s = weakSelf;
            if (!s) return;
            s->_progressView.progress = value;
            s->_progressView.hidden = s->_newTabVisible || value >= 0.999f;
        });
    } else {
        [super observeValueForKeyPath:keyPath ofObject:object change:change context:context];
    }
}

/* MARK: - Top bar */

- (UIButton *)iconButton:(NSString *)systemName action:(SEL)action {
    UIButton *b = [UIButton buttonWithType:UIButtonTypeSystem];
    UIImageSymbolConfiguration *cfg = [UIImageSymbolConfiguration configurationWithPointSize:19
                                                                                    weight:UIImageSymbolWeightMedium];
    [b setImage:[UIImage systemImageNamed:systemName withConfiguration:cfg] forState:UIControlStateNormal];
    b.tintColor = C_TEXT;
    b.translatesAutoresizingMaskIntoConstraints = NO;
    [b addTarget:self action:action forControlEvents:UIControlEventTouchUpInside];
    return b;
}

- (UITextField *)searchFieldWithPlaceholder:(NSString *)placeholder height:(CGFloat)height radius:(CGFloat)radius {
    UITextField *field = [UITextField new];
    field.translatesAutoresizingMaskIntoConstraints = NO;
    field.backgroundColor = C_FIELD;
    field.layer.cornerRadius = radius;
    field.layer.masksToBounds = YES;
    field.textColor = C_TEXT;
    field.tintColor = C_ACCENT;
    field.font = [UIFont systemFontOfSize:15];
    field.attributedPlaceholder = [[NSAttributedString alloc]
        initWithString:placeholder
            attributes:@{NSForegroundColorAttributeName: C_MUTED}];
    field.returnKeyType = UIReturnKeyGo;
    field.keyboardType = UIKeyboardTypeWebSearch;
    field.autocorrectionType = UITextAutocorrectionTypeNo;
    field.autocapitalizationType = UITextAutocapitalizationTypeNone;
    field.spellCheckingType = UITextSpellCheckingTypeNo;
    field.delegate = self;

    UIImageView *icon = [[UIImageView alloc] initWithImage:
        [UIImage systemImageNamed:@"magnifyingglass"
               withConfiguration:[UIImageSymbolConfiguration configurationWithPointSize:15
                                                                                weight:UIImageSymbolWeightMedium]]];
    icon.tintColor = C_MUTED;
    UIView *wrap = [[UIView alloc] initWithFrame:CGRectMake(0, 0, 38, height)];
    icon.frame = CGRectMake(13, (height - 20) / 2.0, 20, 20);
    [wrap addSubview:icon];
    field.leftView = wrap;
    field.leftViewMode = UITextFieldViewModeAlways;
    [field.heightAnchor constraintEqualToConstant:height].active = YES;
    return field;
}

- (void)buildTopBar {
    UIView *bar = [UIView new];
    bar.translatesAutoresizingMaskIntoConstraints = NO;
    bar.backgroundColor = C_BAR;
    [self.view addSubview:bar];
    _topBar = bar;

    UIButton *menu = [self iconButton:@"line.3.horizontal" action:@selector(menuTapped)];
    [bar addSubview:menu];

    UITextField *field = [self searchFieldWithPlaceholder:@"Поиск или адрес" height:42 radius:21];
    [bar addSubview:field];
    _omnibox = field;

    [NSLayoutConstraint activateConstraints:@[
        [bar.topAnchor constraintEqualToAnchor:self.view.safeAreaLayoutGuide.topAnchor],
        [bar.leadingAnchor constraintEqualToAnchor:self.view.leadingAnchor],
        [bar.trailingAnchor constraintEqualToAnchor:self.view.trailingAnchor],
        [bar.heightAnchor constraintEqualToConstant:56],
        [menu.leadingAnchor constraintEqualToAnchor:bar.leadingAnchor constant:6],
        [menu.centerYAnchor constraintEqualToAnchor:bar.centerYAnchor],
        [menu.widthAnchor constraintEqualToConstant:44],
        [menu.heightAnchor constraintEqualToConstant:44],
        [field.leadingAnchor constraintEqualToAnchor:menu.trailingAnchor constant:2],
        [field.trailingAnchor constraintEqualToAnchor:bar.trailingAnchor constant:-10],
        [field.centerYAnchor constraintEqualToAnchor:bar.centerYAnchor],
        [field.heightAnchor constraintEqualToConstant:42],
    ]];
}

/* MARK: - Bottom bar */

- (void)buildBottomBar {
    UIView *bar = [UIView new];
    bar.translatesAutoresizingMaskIntoConstraints = NO;
    bar.backgroundColor = C_BAR;
    [self.view addSubview:bar];
    _bottomBar = bar;

    _backButton = [self iconButton:@"chevron.left" action:@selector(backTapped)];
    _forwardButton = [self iconButton:@"chevron.right" action:@selector(forwardTapped)];
    UIButton *reload = [self iconButton:@"arrow.clockwise" action:@selector(reloadTapped)];
    UIButton *home = [self iconButton:@"house" action:@selector(homeTapped)];

    UIView *tabsWrap = [UIView new];
    tabsWrap.translatesAutoresizingMaskIntoConstraints = NO;
    UIButton *tabsButton = [self iconButton:@"square.on.square" action:@selector(tabsTapped)];
    [tabsWrap addSubview:tabsButton];

    UILabel *count = [UILabel new];
    count.translatesAutoresizingMaskIntoConstraints = NO;
    count.textColor = C_ACCENT;
    count.font = [UIFont systemFontOfSize:11 weight:UIFontWeightBold];
    count.textAlignment = NSTextAlignmentCenter;
    [tabsWrap addSubview:count];
    _tabsCountLabel = count;

    [NSLayoutConstraint activateConstraints:@[
        [tabsWrap.heightAnchor constraintEqualToConstant:46],
        [tabsButton.centerXAnchor constraintEqualToAnchor:tabsWrap.centerXAnchor],
        [tabsButton.centerYAnchor constraintEqualToAnchor:tabsWrap.centerYAnchor],
        [tabsButton.widthAnchor constraintEqualToConstant:44],
        [tabsButton.heightAnchor constraintEqualToConstant:44],
        [count.topAnchor constraintEqualToAnchor:tabsWrap.topAnchor constant:3],
        [count.trailingAnchor constraintEqualToAnchor:tabsWrap.trailingAnchor constant:-8],
        [count.widthAnchor constraintGreaterThanOrEqualToConstant:10],
    ]];

    UIStackView *stack = [[UIStackView alloc] initWithArrangedSubviews:@[_backButton, _forwardButton, reload, home, tabsWrap]];
    stack.translatesAutoresizingMaskIntoConstraints = NO;
    stack.axis = UILayoutConstraintAxisHorizontal;
    stack.distribution = UIStackViewDistributionFillEqually;
    stack.alignment = UIStackViewAlignmentCenter;
    [bar addSubview:stack];

    [NSLayoutConstraint activateConstraints:@[
        [bar.leadingAnchor constraintEqualToAnchor:self.view.leadingAnchor],
        [bar.trailingAnchor constraintEqualToAnchor:self.view.trailingAnchor],
        [bar.bottomAnchor constraintEqualToAnchor:self.view.bottomAnchor],
        [bar.topAnchor constraintEqualToAnchor:self.view.safeAreaLayoutGuide.bottomAnchor constant:-54],
        [stack.topAnchor constraintEqualToAnchor:bar.topAnchor],
        [stack.leadingAnchor constraintEqualToAnchor:bar.leadingAnchor],
        [stack.trailingAnchor constraintEqualToAnchor:bar.trailingAnchor],
        [stack.bottomAnchor constraintEqualToAnchor:self.view.safeAreaLayoutGuide.bottomAnchor],
    ]];
}

- (void)activateMainConstraints {
    [NSLayoutConstraint activateConstraints:@[
        [_webView.topAnchor constraintEqualToAnchor:_topBar.bottomAnchor],
        [_webView.leadingAnchor constraintEqualToAnchor:self.view.leadingAnchor],
        [_webView.trailingAnchor constraintEqualToAnchor:self.view.trailingAnchor],
        [_webView.bottomAnchor constraintEqualToAnchor:_bottomBar.topAnchor],
        [_progressView.topAnchor constraintEqualToAnchor:_topBar.bottomAnchor],
        [_progressView.leadingAnchor constraintEqualToAnchor:self.view.leadingAnchor],
        [_progressView.trailingAnchor constraintEqualToAnchor:self.view.trailingAnchor],
        [_progressView.heightAnchor constraintEqualToConstant:2],
    ]];
}

/* MARK: - New tab overlay */

- (void)buildNewTabOverlay {
    UIScrollView *scroll = [UIScrollView new];
    scroll.translatesAutoresizingMaskIntoConstraints = NO;
    scroll.backgroundColor = C_BG;
    scroll.alwaysBounceVertical = YES;
    [self.view addSubview:scroll];
    _newTabOverlay = scroll;

    UIStackView *content = [UIStackView new];
    content.translatesAutoresizingMaskIntoConstraints = NO;
    content.axis = UILayoutConstraintAxisVertical;
    content.alignment = UIStackViewAlignmentCenter;
    content.spacing = 10;
    [scroll addSubview:content];

    UIImageView *logo = [[UIImageView alloc] initWithImage:[UIImage imageNamed:@"logo"]];
    logo.contentMode = UIViewContentModeScaleAspectFit;
    logo.translatesAutoresizingMaskIntoConstraints = NO;
    [NSLayoutConstraint activateConstraints:@[
        [logo.widthAnchor constraintEqualToConstant:92],
        [logo.heightAnchor constraintEqualToConstant:92],
    ]];

    UILabel *brand = [UILabel new];
    brand.text = @"OPEN";
    brand.textColor = C_TEXT;
    UIFont *brandFont = [UIFont fontWithName:@"Michroma-Regular" size:30];
    brand.font = brandFont ?: [UIFont systemFontOfSize:30 weight:UIFontWeightHeavy];

    UILabel *subtitle = [UILabel new];
    subtitle.text = @"Поиск, вкладки, история и закладки";
    subtitle.textColor = C_MUTED;
    subtitle.font = [UIFont systemFontOfSize:13];
    subtitle.textAlignment = NSTextAlignmentCenter;

    UITextField *search = [self searchFieldWithPlaceholder:@"Введите в поиск…" height:52 radius:26];
    search.font = [UIFont systemFontOfSize:16];
    _ntSearch = search;

    UIStackView *grid = [UIStackView new];
    grid.translatesAutoresizingMaskIntoConstraints = NO;
    grid.axis = UILayoutConstraintAxisVertical;
    grid.spacing = 10;
    grid.alignment = UIStackViewAlignmentFill;

    NSArray<NSArray *> *links = @[
        @[@"Google", @"G", @0x4285F4, @"https://www.google.com"],
        @[@"YouTube", @"Y", @0xFF0033, @"https://m.youtube.com"],
        @[@"Яндекс", @"Я", @0xFC3F1D, @"https://ya.ru"],
        @[@"ВКонтакте", @"VK", @0x0077FF, @"https://m.vk.com"],
        @[@"GitHub", @"GH", @0x6E7681, @"https://github.com"],
        @[@"Википедия", @"W", @0x8A8A8A, @"https://ru.m.wikipedia.org"],
        @[@"Telegram", @"TG", @0x2AABEE, @"https://web.telegram.org"],
        @[@"AI Чат", @"AI", @0x10A37F, @"https://chatgpt.com"],
    ];

    for (int rowIndex = 0; rowIndex < 2; rowIndex++) {
        UIStackView *row = [UIStackView new];
        row.axis = UILayoutConstraintAxisHorizontal;
        row.spacing = 8;
        row.distribution = UIStackViewDistributionFillEqually;
        row.alignment = UIStackViewAlignmentFill;
        for (int colIndex = 0; colIndex < 4; colIndex++) {
            NSArray *item = links[rowIndex * 4 + colIndex];
            QuickLinkButton *button = [[QuickLinkButton alloc] initWithTitle:item[0]
                                                                       badge:item[1]
                                                                       color:RGB([item[2] unsignedIntValue])
                                                                         url:item[3]];
            [button addTarget:self action:@selector(quickLinkTapped:) forControlEvents:UIControlEventTouchUpInside];
            [row addArrangedSubview:button];
        }
        [grid addArrangedSubview:row];
    }

    [content addArrangedSubview:logo];
    [content addArrangedSubview:brand];
    [content addArrangedSubview:subtitle];
    [content addArrangedSubview:search];
    [content addArrangedSubview:grid];
    [content setCustomSpacing:4 afterView:logo];
    [content setCustomSpacing:4 afterView:brand];
    [content setCustomSpacing:26 afterView:subtitle];
    [content setCustomSpacing:26 afterView:search];

    [NSLayoutConstraint activateConstraints:@[
        [scroll.topAnchor constraintEqualToAnchor:_topBar.bottomAnchor],
        [scroll.leadingAnchor constraintEqualToAnchor:self.view.leadingAnchor],
        [scroll.trailingAnchor constraintEqualToAnchor:self.view.trailingAnchor],
        [scroll.bottomAnchor constraintEqualToAnchor:_bottomBar.topAnchor],
        [content.topAnchor constraintEqualToAnchor:scroll.contentLayoutGuide.topAnchor constant:44],
        [content.bottomAnchor constraintEqualToAnchor:scroll.contentLayoutGuide.bottomAnchor constant:-24],
        [content.leadingAnchor constraintEqualToAnchor:scroll.contentLayoutGuide.leadingAnchor],
        [content.trailingAnchor constraintEqualToAnchor:scroll.contentLayoutGuide.trailingAnchor],
        [content.widthAnchor constraintEqualToAnchor:scroll.frameLayoutGuide.widthAnchor],
        [search.widthAnchor constraintEqualToAnchor:content.widthAnchor constant:-44],
        [grid.widthAnchor constraintEqualToAnchor:content.widthAnchor constant:-44],
    ]];
}

/* MARK: - Drawers */

- (void)buildScrimAndDrawers {
    UIControl *scrim = [UIControl new];
    scrim.translatesAutoresizingMaskIntoConstraints = NO;
    scrim.backgroundColor = [UIColor colorWithWhite:0 alpha:0.6];
    scrim.alpha = 0;
    scrim.hidden = YES;
    [scrim addTarget:self action:@selector(scrimTapped) forControlEvents:UIControlEventTouchUpInside];
    [self.view addSubview:scrim];
    _scrim = scrim;

    /* left drawer: menu */
    UIView *left = [UIView new];
    left.translatesAutoresizingMaskIntoConstraints = NO;
    left.backgroundColor = C_CARD;
    left.layer.shadowColor = [UIColor blackColor].CGColor;
    left.layer.shadowOpacity = 0.35f;
    left.layer.shadowRadius = 12;
    left.layer.shadowOffset = CGSizeMake(2, 0);
    [self.view addSubview:left];
    _leftDrawer = left;

    UIStackView *leftStack = [UIStackView new];
    leftStack.translatesAutoresizingMaskIntoConstraints = NO;
    leftStack.axis = UILayoutConstraintAxisVertical;
    leftStack.alignment = UIStackViewAlignmentFill;
    leftStack.spacing = 2;
    [left addSubview:leftStack];

    UIStackView *header = [UIStackView new];
    header.axis = UILayoutConstraintAxisHorizontal;
    header.alignment = UIStackViewAlignmentCenter;
    header.spacing = 12;
    header.layoutMarginsRelativeArrangement = YES;
    header.layoutMargins = UIEdgeInsetsMake(14, 20, 16, 16);

    UIImageView *logo = [[UIImageView alloc] initWithImage:[UIImage imageNamed:@"logo"]];
    logo.contentMode = UIViewContentModeScaleAspectFit;
    logo.translatesAutoresizingMaskIntoConstraints = NO;
    [NSLayoutConstraint activateConstraints:@[
        [logo.widthAnchor constraintEqualToConstant:40],
        [logo.heightAnchor constraintEqualToConstant:40],
    ]];

    UILabel *brand = [UILabel new];
    brand.text = @"OPEN";
    brand.textColor = C_TEXT;
    UIFont *brandFont = [UIFont fontWithName:@"Michroma-Regular" size:20];
    brand.font = brandFont ?: [UIFont systemFontOfSize:20 weight:UIFontWeightHeavy];

    [header addArrangedSubview:logo];
    [header addArrangedSubview:brand];

    [leftStack addArrangedSubview:header];
    [leftStack addArrangedSubview:[self menuRow:@"plus" title:@"Новая вкладка" action:@selector(newTabTapped)]];
    [leftStack addArrangedSubview:[self menuRow:@"clock.arrow.circlepath" title:@"История" action:@selector(historyTapped)]];
    [leftStack addArrangedSubview:[self menuRow:@"bookmark" title:@"Закладки" action:@selector(bookmarksTapped)]];
    [leftStack addArrangedSubview:[self menuRow:@"star" title:@"Добавить в закладки" action:@selector(toggleBookmarkTapped)]];
    [leftStack addArrangedSubview:[self dividerView]];
    [leftStack addArrangedSubview:[self menuRow:@"gearshape" title:@"Настройки" action:@selector(settingsTapped)]];
    [leftStack addArrangedSubview:[self menuRow:@"info.circle" title:@"О программе" action:@selector(aboutTapped)]];

    UILabel *footer = [UILabel new];
    footer.translatesAutoresizingMaskIntoConstraints = NO;
    footer.text = @"Open Browser Mobile 1.0.0";
    footer.textColor = C_MUTED;
    footer.font = [UIFont systemFontOfSize:12];
    [left addSubview:footer];

    /* right drawer: tabs */
    UIView *right = [UIView new];
    right.translatesAutoresizingMaskIntoConstraints = NO;
    right.backgroundColor = C_CARD;
    right.layer.shadowColor = [UIColor blackColor].CGColor;
    right.layer.shadowOpacity = 0.35f;
    right.layer.shadowRadius = 12;
    right.layer.shadowOffset = CGSizeMake(-2, 0);
    [self.view addSubview:right];
    _rightDrawer = right;

    UIStackView *rightHeader = [UIStackView new];
    rightHeader.translatesAutoresizingMaskIntoConstraints = NO;
    rightHeader.axis = UILayoutConstraintAxisHorizontal;
    rightHeader.alignment = UIStackViewAlignmentCenter;
    rightHeader.spacing = 8;
    rightHeader.layoutMarginsRelativeArrangement = YES;
    rightHeader.layoutMargins = UIEdgeInsetsMake(18, 18, 10, 12);

    UILabel *tabsTitle = [UILabel new];
    tabsTitle.text = @"Вкладки";
    tabsTitle.textColor = C_TEXT;
    tabsTitle.font = [UIFont systemFontOfSize:19 weight:UIFontWeightBold];

    UIView *spacer = [UIView new];
    [spacer setContentHuggingPriority:UILayoutPriorityDefaultLow forAxis:UILayoutConstraintAxisHorizontal];
    [spacer setContentCompressionResistancePriority:UILayoutPriorityDefaultLow forAxis:UILayoutConstraintAxisHorizontal];

    UIButton *addButton = [UIButton buttonWithType:UIButtonTypeSystem];
    [addButton setTitle:@"+ Новая" forState:UIControlStateNormal];
    [addButton setTitleColor:C_ACCENT forState:UIControlStateNormal];
    addButton.titleLabel.font = [UIFont systemFontOfSize:14 weight:UIFontWeightBold];
    [addButton addTarget:self action:@selector(newTabTapped) forControlEvents:UIControlEventTouchUpInside];

    [rightHeader addArrangedSubview:tabsTitle];
    [rightHeader addArrangedSubview:spacer];
    [rightHeader addArrangedSubview:addButton];
    [right addSubview:rightHeader];

    UIScrollView *tabsScroll = [UIScrollView new];
    tabsScroll.translatesAutoresizingMaskIntoConstraints = NO;
    [right addSubview:tabsScroll];

    UIStackView *tabsStack = [UIStackView new];
    tabsStack.translatesAutoresizingMaskIntoConstraints = NO;
    tabsStack.axis = UILayoutConstraintAxisVertical;
    tabsStack.alignment = UIStackViewAlignmentFill;
    tabsStack.spacing = 6;
    [tabsScroll addSubview:tabsStack];
    _tabsStack = tabsStack;

    CGFloat dw = [self drawerWidth];
    [NSLayoutConstraint activateConstraints:@[
        [scrim.topAnchor constraintEqualToAnchor:self.view.topAnchor],
        [scrim.bottomAnchor constraintEqualToAnchor:self.view.bottomAnchor],
        [scrim.leadingAnchor constraintEqualToAnchor:self.view.leadingAnchor],
        [scrim.trailingAnchor constraintEqualToAnchor:self.view.trailingAnchor],

        [left.leadingAnchor constraintEqualToAnchor:self.view.leadingAnchor],
        [left.topAnchor constraintEqualToAnchor:self.view.topAnchor],
        [left.bottomAnchor constraintEqualToAnchor:self.view.bottomAnchor],
        [left.widthAnchor constraintEqualToConstant:dw],

        [leftStack.topAnchor constraintEqualToAnchor:left.topAnchor constant:28],
        [leftStack.leadingAnchor constraintEqualToAnchor:left.leadingAnchor],
        [leftStack.trailingAnchor constraintEqualToAnchor:left.trailingAnchor],
        [footer.leadingAnchor constraintEqualToAnchor:left.leadingAnchor constant:22],
        [footer.bottomAnchor constraintEqualToAnchor:left.safeAreaLayoutGuide.bottomAnchor constant:-14],

        [right.trailingAnchor constraintEqualToAnchor:self.view.trailingAnchor],
        [right.topAnchor constraintEqualToAnchor:self.view.topAnchor],
        [right.bottomAnchor constraintEqualToAnchor:self.view.bottomAnchor],
        [right.widthAnchor constraintEqualToConstant:dw],

        [rightHeader.topAnchor constraintEqualToAnchor:right.topAnchor constant:24],
        [rightHeader.leadingAnchor constraintEqualToAnchor:right.leadingAnchor],
        [rightHeader.trailingAnchor constraintEqualToAnchor:right.trailingAnchor],

        [tabsScroll.topAnchor constraintEqualToAnchor:rightHeader.bottomAnchor],
        [tabsScroll.leadingAnchor constraintEqualToAnchor:right.leadingAnchor],
        [tabsScroll.trailingAnchor constraintEqualToAnchor:right.trailingAnchor],
        [tabsScroll.bottomAnchor constraintEqualToAnchor:right.bottomAnchor],

        [tabsStack.topAnchor constraintEqualToAnchor:tabsScroll.contentLayoutGuide.topAnchor constant:6],
        [tabsStack.leadingAnchor constraintEqualToAnchor:tabsScroll.contentLayoutGuide.leadingAnchor constant:10],
        [tabsStack.trailingAnchor constraintEqualToAnchor:tabsScroll.contentLayoutGuide.trailingAnchor constant:-10],
        [tabsStack.bottomAnchor constraintEqualToAnchor:tabsScroll.contentLayoutGuide.bottomAnchor constant:-16],
        [tabsStack.widthAnchor constraintEqualToAnchor:tabsScroll.frameLayoutGuide.widthAnchor constant:-20],
    ]];

    _leftDrawer.transform = CGAffineTransformMakeTranslation(-dw, 0);
    _leftDrawer.hidden = YES;
    _rightDrawer.transform = CGAffineTransformMakeTranslation(dw, 0);
    _rightDrawer.hidden = YES;
}

- (UIButton *)menuRow:(NSString *)icon title:(NSString *)title action:(SEL)action {
    UIButton *b = [UIButton buttonWithType:UIButtonTypeSystem];
    UIImageSymbolConfiguration *cfg = [UIImageSymbolConfiguration configurationWithPointSize:17
                                                                                    weight:UIImageSymbolWeightRegular];
    [b setImage:[UIImage systemImageNamed:icon withConfiguration:cfg] forState:UIControlStateNormal];
    [b setTitle:title forState:UIControlStateNormal];
    [b setTitleColor:C_TEXT forState:UIControlStateNormal];
    b.tintColor = C_TEXT;
    b.titleLabel.font = [UIFont systemFontOfSize:15 weight:UIFontWeightRegular];
    b.contentHorizontalAlignment = UIControlContentHorizontalAlignmentLeft;
#pragma clang diagnostic push
#pragma clang diagnostic ignored "-Wdeprecated-declarations"
    b.titleEdgeInsets = UIEdgeInsetsMake(0, 16, 0, 0);
    b.contentEdgeInsets = UIEdgeInsetsMake(0, 20, 0, 16);
#pragma clang diagnostic pop
    [b addTarget:self action:action forControlEvents:UIControlEventTouchUpInside];
    [b.heightAnchor constraintEqualToConstant:50].active = YES;
    return b;
}

- (UIView *)dividerView {
    UIView *wrap = [UIView new];
    UIView *line = [UIView new];
    line.translatesAutoresizingMaskIntoConstraints = NO;
    line.backgroundColor = [[UIColor whiteColor] colorWithAlphaComponent:0.08];
    [wrap addSubview:line];
    [NSLayoutConstraint activateConstraints:@[
        [line.heightAnchor constraintEqualToConstant:1],
        [line.leadingAnchor constraintEqualToAnchor:wrap.leadingAnchor constant:18],
        [line.trailingAnchor constraintEqualToAnchor:wrap.trailingAnchor constant:-18],
        [line.topAnchor constraintEqualToAnchor:wrap.topAnchor constant:6],
        [line.bottomAnchor constraintEqualToAnchor:wrap.bottomAnchor constant:-6],
    ]];
    return wrap;
}

- (UIView *)tabRowAtIndex:(NSInteger)index {
    UIView *row = [UIView new];
    row.translatesAutoresizingMaskIntoConstraints = NO;
    row.backgroundColor = (index == _activeTab) ? [C_ACCENT colorWithAlphaComponent:0.22] : [UIColor clearColor];
    row.layer.cornerRadius = 14;

    NSString *url = _tabURLs[index];
    NSString *title = _tabTitles[index];
    if (title.length == 0) title = @"Новая вкладка";

    UILabel *titleLabel = [UILabel new];
    titleLabel.translatesAutoresizingMaskIntoConstraints = NO;
    titleLabel.text = title;
    titleLabel.textColor = C_TEXT;
    titleLabel.font = [UIFont systemFontOfSize:14 weight:UIFontWeightSemibold];
    titleLabel.lineBreakMode = NSLineBreakByTruncatingTail;

    UILabel *subtitleLabel = [UILabel new];
    subtitleLabel.translatesAutoresizingMaskIntoConstraints = NO;
    subtitleLabel.text = url.length == 0 ? @"Новая вкладка" : [self prettyUrlString:url];
    subtitleLabel.textColor = C_MUTED;
    subtitleLabel.font = [UIFont systemFontOfSize:12 weight:UIFontWeightRegular];
    subtitleLabel.lineBreakMode = NSLineBreakByTruncatingTail;

    UIButton *select = [UIButton buttonWithType:UIButtonTypeCustom];
    select.translatesAutoresizingMaskIntoConstraints = NO;
    select.tag = index;
    [select addTarget:self action:@selector(tabRowTapped:) forControlEvents:UIControlEventTouchUpInside];

    UIButton *close = [UIButton buttonWithType:UIButtonTypeSystem];
    close.translatesAutoresizingMaskIntoConstraints = NO;
    [close setImage:[UIImage systemImageNamed:@"xmark"
                                   withConfiguration:[UIImageSymbolConfiguration configurationWithPointSize:13
                                                                                                    weight:UIImageSymbolWeightSemibold]]
           forState:UIControlStateNormal];
    close.tintColor = C_MUTED;
    close.tag = index;
    [close addTarget:self action:@selector(tabCloseTapped:) forControlEvents:UIControlEventTouchUpInside];

    [row addSubview:titleLabel];
    [row addSubview:subtitleLabel];
    [row addSubview:select];
    [row addSubview:close];

    [NSLayoutConstraint activateConstraints:@[
        [row.heightAnchor constraintEqualToConstant:58],
        [titleLabel.leadingAnchor constraintEqualToAnchor:row.leadingAnchor constant:12],
        [titleLabel.trailingAnchor constraintLessThanOrEqualToAnchor:close.leadingAnchor constant:-4],
        [titleLabel.topAnchor constraintEqualToAnchor:row.topAnchor constant:9],
        [subtitleLabel.leadingAnchor constraintEqualToAnchor:titleLabel.leadingAnchor],
        [subtitleLabel.trailingAnchor constraintLessThanOrEqualToAnchor:close.leadingAnchor constant:-4],
        [subtitleLabel.topAnchor constraintEqualToAnchor:titleLabel.bottomAnchor constant:2],
        [select.leadingAnchor constraintEqualToAnchor:row.leadingAnchor],
        [select.trailingAnchor constraintEqualToAnchor:close.leadingAnchor],
        [select.topAnchor constraintEqualToAnchor:row.topAnchor],
        [select.bottomAnchor constraintEqualToAnchor:row.bottomAnchor],
        [close.trailingAnchor constraintEqualToAnchor:row.trailingAnchor constant:-4],
        [close.centerYAnchor constraintEqualToAnchor:row.centerYAnchor],
        [close.widthAnchor constraintEqualToConstant:36],
        [close.heightAnchor constraintEqualToConstant:36],
    ]];
    return row;
}

- (void)updateTabsList {
    if (!_tabsStack) return;
    for (UIView *v in [_tabsStack.arrangedSubviews copy]) {
        [_tabsStack removeArrangedSubview:v];
        [v removeFromSuperview];
    }
    for (NSUInteger i = 0; i < _tabURLs.count; i++) {
        [_tabsStack addArrangedSubview:[self tabRowAtIndex:(NSInteger)i]];
    }
}

- (void)openLeftDrawer {
    if (_rightOpen) [self closeRightInstant];
    [self updateTabsList];
    _leftOpen = YES;
    _leftDrawer.hidden = NO;
    _scrim.hidden = NO;
    _scrim.alpha = 0;
    __weak typeof(self) weakSelf = self;
    [UIView animateWithDuration:0.22 animations:^{
        BrowserViewController *s = weakSelf;
        if (!s) return;
        s->_leftDrawer.transform = CGAffineTransformIdentity;
        s->_scrim.alpha = 1;
    }];
}

- (void)openRightDrawer {
    if (_leftOpen) [self closeLeftInstant];
    [self updateTabsList];
    _rightOpen = YES;
    _rightDrawer.hidden = NO;
    _scrim.hidden = NO;
    _scrim.alpha = 0;
    __weak typeof(self) weakSelf = self;
    [UIView animateWithDuration:0.22 animations:^{
        BrowserViewController *s = weakSelf;
        if (!s) return;
        s->_rightDrawer.transform = CGAffineTransformIdentity;
        s->_scrim.alpha = 1;
    }];
}

- (void)closeLeftInstant {
    _leftOpen = NO;
    [_leftDrawer.layer removeAllAnimations];
    _leftDrawer.transform = CGAffineTransformMakeTranslation(-[self drawerWidth], 0);
    _leftDrawer.hidden = YES;
}

- (void)closeRightInstant {
    _rightOpen = NO;
    [_rightDrawer.layer removeAllAnimations];
    _rightDrawer.transform = CGAffineTransformMakeTranslation([self drawerWidth], 0);
    _rightDrawer.hidden = YES;
}

- (void)closeDrawers {
    BOOL wasOpen = _leftOpen || _rightOpen;
    _leftOpen = NO;
    _rightOpen = NO;
    if (!wasOpen) return;
    __weak typeof(self) weakSelf = self;
    [UIView animateWithDuration:0.2 animations:^{
        BrowserViewController *s = weakSelf;
        if (!s) return;
        CGFloat dw = [s drawerWidth];
        s->_leftDrawer.transform = CGAffineTransformMakeTranslation(-dw, 0);
        s->_rightDrawer.transform = CGAffineTransformMakeTranslation(dw, 0);
        s->_scrim.alpha = 0;
    } completion:^(BOOL finished) {
        BrowserViewController *s = weakSelf;
        if (!s) return;
        if (!s->_leftOpen) s->_leftDrawer.hidden = YES;
        if (!s->_rightOpen) s->_rightDrawer.hidden = YES;
        if (!s->_leftOpen && !s->_rightOpen) s->_scrim.hidden = YES;
    }];
}

/* MARK: - Tabs and navigation */

- (NSString *)currentURLString {
    if (!_newTabVisible && _webView.URL) {
        NSString *scheme = _webView.URL.scheme;
        if ([scheme isEqualToString:@"http"] || [scheme isEqualToString:@"https"]) {
            return _webView.URL.absoluteString;
        }
    }
    NSString *tabURL = _tabURLs[_activeTab];
    return tabURL.length > 0 ? tabURL : nil;
}

- (void)showNewTab {
    _newTabVisible = YES;
    _newTabOverlay.hidden = NO;
    _webView.hidden = YES;
    _progressView.hidden = YES;
    _omnibox.text = @"";
    [_omnibox resignFirstResponder];
    [self updateTabsList];
    [self updateNavButtons];
}

- (void)navigateTo:(NSString *)raw {
    NSString *urlString = [self resolveInput:raw];
    if (!urlString) return;
    NSURL *url = [NSURL URLWithString:urlString];
    if (!url) return;
    [self.view endEditing:YES];
    [self closeDrawers];
    _tabURLs[_activeTab] = urlString;
    _tabTitles[_activeTab] = [self prettyUrlString:urlString];
    _newTabVisible = NO;
    _newTabOverlay.hidden = YES;
    _webView.hidden = NO;
    [_omnibox resignFirstResponder];
    _omnibox.text = [self prettyUrlString:urlString];
    [_webView loadRequest:[NSURLRequest requestWithURL:url]];
    [self updateTabsList];
    [self updateNavButtons];
}

- (void)loadBlank {
    [_webView stopLoading];
    NSURL *blank = [NSURL URLWithString:@"about:blank"];
    if (blank) [_webView loadRequest:[NSURLRequest requestWithURL:blank]];
}

- (void)goHome {
    _tabURLs[_activeTab] = @"";
    _tabTitles[_activeTab] = @"Новая вкладка";
    [self loadBlank];
    [self showNewTab];
    [self updateTabsList];
}

- (void)newTab {
    [_tabURLs addObject:@""];
    [_tabTitles addObject:@"Новая вкладка"];
    _activeTab = (NSInteger)_tabURLs.count - 1;
    [self loadBlank];
    [self showNewTab];
}

- (void)switchToTab:(NSInteger)index {
    if (index < 0 || index >= (NSInteger)_tabURLs.count || index == _activeTab) return;
    _activeTab = index;
    NSString *tabURL = _tabURLs[index];
    if (tabURL.length == 0) {
        [self loadBlank];
        [self showNewTab];
        return;
    }
    _newTabVisible = NO;
    _newTabOverlay.hidden = YES;
    _webView.hidden = NO;
    _omnibox.text = [self prettyUrlString:tabURL];
    [_webView stopLoading];
    NSURL *url = [NSURL URLWithString:tabURL];
    if (url) [_webView loadRequest:[NSURLRequest requestWithURL:url]];
    [self updateTabsList];
    [self updateNavButtons];
}

- (void)closeTabAtIndex:(NSInteger)index {
    if (index < 0 || index >= (NSInteger)_tabURLs.count) return;
    if (_tabURLs.count == 1) {
        _tabURLs[0] = @"";
        _tabTitles[0] = @"Новая вкладка";
        [self loadBlank];
        [self showNewTab];
        return;
    }
    [_tabURLs removeObjectAtIndex:index];
    [_tabTitles removeObjectAtIndex:index];
    if (index < _activeTab) {
        _activeTab -= 1;
    } else if (index == _activeTab) {
        _activeTab = MIN(_activeTab, (NSInteger)_tabURLs.count - 1);
        NSString *tabURL = _tabURLs[_activeTab];
        if (tabURL.length == 0) {
            [self loadBlank];
            [self showNewTab];
        } else {
            _newTabVisible = NO;
            _newTabOverlay.hidden = YES;
            _webView.hidden = NO;
            _omnibox.text = [self prettyUrlString:tabURL];
            [_webView stopLoading];
            NSURL *url = [NSURL URLWithString:tabURL];
            if (url) [_webView loadRequest:[NSURLRequest requestWithURL:url]];
        }
    }
    [self updateTabsList];
    [self updateNavButtons];
}

- (void)updateNavButtons {
    BOOL canBack = !_newTabVisible && _webView.canGoBack;
    BOOL canForward = !_newTabVisible && _webView.canGoForward;
    _backButton.enabled = canBack;
    _backButton.alpha = canBack ? 1.0 : 0.35;
    _forwardButton.enabled = canForward;
    _forwardButton.alpha = canForward ? 1.0 : 0.35;
    _tabsCountLabel.text = [NSString stringWithFormat:@"%lu", (unsigned long)_tabURLs.count];
}

/* MARK: - URL helpers */

- (NSString *)engineKey {
    NSString *key = [[NSUserDefaults standardUserDefaults] stringForKey:@"engine"];
    if (!key) return @"google";
    for (NSDictionary *e in _engines) {
        if ([e[@"key"] isEqualToString:key]) return key;
    }
    return @"google";
}

- (NSString *)engineURLForQuery:(NSString *)query {
    NSString *key = [self engineKey];
    NSString *base = _engines[0][@"url"];
    for (NSDictionary *e in _engines) {
        if ([e[@"key"] isEqualToString:key]) {
            base = e[@"url"];
            break;
        }
    }
    NSString *encoded = [query stringByAddingPercentEncodingWithAllowedCharacters:[NSCharacterSet URLQueryAllowedCharacterSet]];
    return [base stringByAppendingString:encoded ?: query];
}

- (NSString *)resolveInput:(NSString *)raw {
    NSString *q = [raw stringByTrimmingCharactersInSet:[NSCharacterSet whitespaceAndNewlineCharacterSet]];
    if (q.length == 0) return nil;
    NSString *lower = q.lowercaseString;
    if ([lower hasPrefix:@"http://"] || [lower hasPrefix:@"https://"]) return q;
    NSRange full = NSMakeRange(0, q.length);
    NSRegularExpression *hostRe = [NSRegularExpression regularExpressionWithPattern:@"^[\\w.-]+(:\\d+)?(/.*)?$"
                                                                           options:0
                                                                             error:nil];
    BOOL looksLikeHost = ![q containsString:@" "] &&
        [hostRe firstMatchInString:q options:0 range:full] != nil &&
        ([q containsString:@"."] || [lower hasPrefix:@"localhost"]);
    if (looksLikeHost) return [@"https://" stringByAppendingString:q];
    NSRegularExpression *schemeRe = [NSRegularExpression regularExpressionWithPattern:@"^[a-z][a-z0-9+.-]*:.*"
                                                                             options:0
                                                                               error:nil];
    if ([schemeRe firstMatchInString:lower options:0 range:full] != nil) {
        [self toast:@"Ссылка не поддерживается"];
        return nil;
    }
    return [self engineURLForQuery:q];
}

- (NSString *)prettyUrlString:(NSString *)url {
    NSString *s = url ?: @"";
    if ([s hasPrefix:@"https://"]) {
        s = [s substringFromIndex:8];
    } else if ([s hasPrefix:@"http://"]) {
        s = [s substringFromIndex:7];
    }
    if ([s hasSuffix:@"/"]) s = [s substringToIndex:s.length - 1];
    return s;
}

/* MARK: - History and bookmarks */

- (NSArray<NSDictionary *> *)loadHistory {
    NSArray *arr = [[NSUserDefaults standardUserDefaults] arrayForKey:@"history"];
    return arr ?: @[];
}

- (void)recordHistoryURL:(NSString *)url title:(NSString *)title {
    if (![url hasPrefix:@"http://"] && ![url hasPrefix:@"https://"]) return;
    NSMutableArray *items = [NSMutableArray array];
    NSString *t = title.length > 0 ? title : [self prettyUrlString:url];
    [items addObject:@{@"u": url, @"t": t}];
    for (NSDictionary *old in [self loadHistory]) {
        NSString *oldURL = old[@"u"];
        if (oldURL && ![oldURL isEqualToString:url] && items.count < 200) {
            [items addObject:old];
        }
    }
    [[NSUserDefaults standardUserDefaults] setObject:items forKey:@"history"];
}

- (NSArray<NSDictionary *> *)loadBookmarks {
    NSArray *arr = [[NSUserDefaults standardUserDefaults] arrayForKey:@"bookmarks"];
    return arr ?: @[];
}

- (NSString *)shortTitle:(NSString *)title fallback:(NSString *)fallback {
    NSString *value = title.length > 0 ? title : fallback;
    if (value.length > 42) {
        return [[value substringToIndex:42] stringByAppendingString:@"…"];
    }
    return value;
}

- (void)presentSheetWithTitle:(NSString *)title actions:(NSArray<UIAlertAction *> *)actions {
    UIAlertController *sheet = [UIAlertController alertControllerWithTitle:title
                                                                   message:nil
                                                            preferredStyle:UIAlertControllerStyleActionSheet];
    for (UIAlertAction *a in actions) [sheet addAction:a];
    [sheet addAction:[UIAlertAction actionWithTitle:@"Закрыть" style:UIAlertActionStyleCancel handler:nil]];
    UIPopoverPresentationController *pop = sheet.popoverPresentationController;
    if (pop) {
        pop.sourceView = self.view;
        pop.sourceRect = CGRectMake(CGRectGetMidX(self.view.bounds), CGRectGetMaxY(self.view.bounds) - 80, 1, 1);
        pop.permittedArrowDirections = 0;
    }
    [self presentViewController:sheet animated:YES completion:nil];
}

- (void)openHistory {
    NSArray<NSDictionary *> *items = [self loadHistory];
    if (items.count == 0) {
        [self toast:@"История пока пуста"];
        return;
    }
    NSMutableArray<UIAlertAction *> *actions = [NSMutableArray array];
    NSUInteger limit = MIN(items.count, (NSUInteger)15);
    for (NSUInteger i = 0; i < limit; i++) {
        NSDictionary *item = items[i];
        NSString *url = item[@"u"] ?: @"";
        NSString *title = item[@"t"] ?: @"";
        NSString *label = [self shortTitle:title fallback:[self prettyUrlString:url]];
        [actions addObject:[UIAlertAction actionWithTitle:label style:UIAlertActionStyleDefault handler:^(UIAlertAction *a) {
            [self navigateTo:url];
        }]];
    }
    [actions addObject:[UIAlertAction actionWithTitle:@"Очистить историю" style:UIAlertActionStyleDestructive handler:^(UIAlertAction *a) {
        [[NSUserDefaults standardUserDefaults] removeObjectForKey:@"history"];
        [self toast:@"История очищена"];
    }]];
    [self presentSheetWithTitle:@"История" actions:actions];
}

- (void)openBookmarks {
    NSArray<NSDictionary *> *items = [self loadBookmarks];
    if (items.count == 0) {
        [self toast:@"Закладок пока нет"];
        return;
    }
    NSMutableArray<UIAlertAction *> *actions = [NSMutableArray array];
    NSUInteger limit = MIN(items.count, (NSUInteger)15);
    for (NSUInteger i = 0; i < limit; i++) {
        NSDictionary *item = items[i];
        NSString *url = item[@"u"] ?: @"";
        NSString *title = item[@"t"] ?: @"";
        NSString *label = [self shortTitle:title fallback:[self prettyUrlString:url]];
        [actions addObject:[UIAlertAction actionWithTitle:label style:UIAlertActionStyleDefault handler:^(UIAlertAction *a) {
            [self navigateTo:url];
        }]];
    }
    [actions addObject:[UIAlertAction actionWithTitle:@"Очистить закладки" style:UIAlertActionStyleDestructive handler:^(UIAlertAction *a) {
        [[NSUserDefaults standardUserDefaults] removeObjectForKey:@"bookmarks"];
        [self toast:@"Закладки очищены"];
    }]];
    [self presentSheetWithTitle:@"Закладки" actions:actions];
}

- (void)toggleBookmark {
    NSString *url = [self currentURLString];
    if (!url || _newTabVisible) {
        [self toast:@"Сначала откройте сайт"];
        return;
    }
    NSMutableArray *items = [[self loadBookmarks] mutableCopy];
    NSInteger existing = -1;
    for (NSUInteger i = 0; i < items.count; i++) {
        if ([items[i][@"u"] isEqual:url]) { existing = (NSInteger)i; break; }
    }
    if (existing >= 0) {
        [items removeObjectAtIndex:(NSUInteger)existing];
        [[NSUserDefaults standardUserDefaults] setObject:items forKey:@"bookmarks"];
        [self toast:@"Удалено из закладок"];
    } else {
        NSString *title = _webView.title.length > 0 ? _webView.title : [self prettyUrlString:url];
        [items insertObject:@{@"u": url, @"t": title} atIndex:0];
        [[NSUserDefaults standardUserDefaults] setObject:items forKey:@"bookmarks"];
        [self toast:@"Добавлено в закладки"];
    }
}

/* MARK: - Settings and about */

- (void)openSettings {
    NSString *current = [self engineKey];
    NSMutableArray<UIAlertAction *> *actions = [NSMutableArray array];
    for (NSDictionary *engine in _engines) {
        NSString *key = engine[@"key"];
        NSString *label = engine[@"label"];
        NSString *title = [[key isEqualToString:current] ? @"✓ " : @"" stringByAppendingString:label];
        [actions addObject:[UIAlertAction actionWithTitle:title style:UIAlertActionStyleDefault handler:^(UIAlertAction *a) {
            [[NSUserDefaults standardUserDefaults] setObject:key forKey:@"engine"];
            [self toast:[NSString stringWithFormat:@"Поиск: %@", label]];
        }]];
    }
    [actions addObject:[UIAlertAction actionWithTitle:@"Очистить историю и данные" style:UIAlertActionStyleDestructive handler:^(UIAlertAction *a) {
        [self clearBrowsingData];
    }]];
    [self presentSheetWithTitle:@"Поисковая система" actions:actions];
}

- (void)clearBrowsingData {
    [[WKWebsiteDataStore defaultDataStore] removeDataOfTypes:[WKWebsiteDataStore allWebsiteDataTypes]
                                               modifiedSince:[NSDate distantPast]
                                           completionHandler:^{}];
    [[NSUserDefaults standardUserDefaults] removeObjectForKey:@"history"];
    [self toast:@"История и данные сайтов очищены"];
}

- (void)openAbout {
    UIAlertController *alert = [UIAlertController
        alertControllerWithTitle:@"Open Browser Mobile"
                         message:@"Версия 1.0.0\n\nЛёгкий браузер для телефона: поиск, вкладки, история и закладки.\n\ngithub.com/viptopchick123-cmd/OpenBrowser"
                  preferredStyle:UIAlertControllerStyleAlert];
    [alert addAction:[UIAlertAction actionWithTitle:@"ОК" style:UIAlertActionStyleDefault handler:nil]];
    [self presentViewController:alert animated:YES completion:nil];
}

- (void)toast:(NSString *)text {
    UILabel *label = [UILabel new];
    label.translatesAutoresizingMaskIntoConstraints = NO;
    label.text = [NSString stringWithFormat:@"  %@  ", text];
    label.textColor = C_TEXT;
    label.backgroundColor = RGB(0x2A3045);
    label.font = [UIFont systemFontOfSize:13 weight:UIFontWeightMedium];
    label.textAlignment = NSTextAlignmentCenter;
    label.numberOfLines = 0;
    label.layer.cornerRadius = 16;
    label.layer.masksToBounds = YES;
    [self.view addSubview:label];
    [NSLayoutConstraint activateConstraints:@[
        [label.centerXAnchor constraintEqualToAnchor:self.view.centerXAnchor],
        [label.bottomAnchor constraintEqualToAnchor:_bottomBar.topAnchor constant:-16],
        [label.leadingAnchor constraintGreaterThanOrEqualToAnchor:self.view.leadingAnchor constant:24],
        [label.trailingAnchor constraintLessThanOrEqualToAnchor:self.view.trailingAnchor constant:-24],
        [label.heightAnchor constraintGreaterThanOrEqualToConstant:36],
    ]];
    label.alpha = 0;
    [UIView animateWithDuration:0.2 animations:^{
        label.alpha = 1;
    } completion:^(BOOL finished) {
        [UIView animateWithDuration:0.3 delay:1.6 options:0 animations:^{
            label.alpha = 0;
        } completion:^(BOOL done) {
            [label removeFromSuperview];
        }];
    }];
}

/* MARK: - Actions */

- (void)menuTapped {
    [self.view endEditing:YES];
    if (_leftOpen) [self closeDrawers]; else [self openLeftDrawer];
}

- (void)tabsTapped {
    [self.view endEditing:YES];
    if (_rightOpen) [self closeDrawers]; else [self openRightDrawer];
}

- (void)scrimTapped {
    [self closeDrawers];
}

- (void)newTabTapped {
    [self closeDrawers];
    [self newTab];
}

- (void)historyTapped {
    [self closeDrawers];
    [self openHistory];
}

- (void)bookmarksTapped {
    [self closeDrawers];
    [self openBookmarks];
}

- (void)toggleBookmarkTapped {
    [self closeDrawers];
    [self toggleBookmark];
}

- (void)settingsTapped {
    [self closeDrawers];
    [self openSettings];
}

- (void)aboutTapped {
    [self closeDrawers];
    [self openAbout];
}

- (void)backTapped {
    if (!_newTabVisible && _webView.canGoBack) [_webView goBack];
}

- (void)forwardTapped {
    if (!_newTabVisible && _webView.canGoForward) [_webView goForward];
}

- (void)reloadTapped {
    if (!_newTabVisible) [_webView reload];
}

- (void)homeTapped {
    [self closeDrawers];
    [self goHome];
}

- (void)quickLinkTapped:(QuickLinkButton *)sender {
    [self navigateTo:sender.linkURL];
}

- (void)tabRowTapped:(UIButton *)sender {
    [self closeDrawers];
    [self switchToTab:sender.tag];
}

- (void)tabCloseTapped:(UIButton *)sender {
    [self closeTabAtIndex:sender.tag];
}

/* MARK: - UITextFieldDelegate */

- (BOOL)textFieldShouldReturn:(UITextField *)textField {
    if (textField == _omnibox) {
        NSString *text = textField.text ?: @"";
        [textField resignFirstResponder];
        [self navigateTo:text];
        return YES;
    }
    if (textField == _ntSearch) {
        NSString *text = textField.text ?: @"";
        textField.text = @"";
        [textField resignFirstResponder];
        [self navigateTo:text];
        return YES;
    }
    return YES;
}

- (void)textFieldDidBeginEditing:(UITextField *)textField {
    if (textField == _omnibox) {
        dispatch_async(dispatch_get_main_queue(), ^{
            [textField selectAll:nil];
        });
    }
}

/* MARK: - WKNavigationDelegate */

- (void)webView:(WKWebView *)webView didStartProvisionalNavigation:(WKNavigation *)navigation {
    NSURL *url = webView.URL;
    if (!url || [url.scheme isEqualToString:@"about"]) return;
    NSString *s = url.absoluteString;
    if (!s) return;
    _tabURLs[_activeTab] = s;
    if (!_omnibox.isFirstResponder) _omnibox.text = [self prettyUrlString:s];
    _progressView.hidden = _newTabVisible;
    [self updateNavButtons];
}

- (void)webView:(WKWebView *)webView didCommitNavigation:(WKNavigation *)navigation {
    [self updateNavButtons];
}

- (void)webView:(WKWebView *)webView didFinishNavigation:(WKNavigation *)navigation {
    _progressView.hidden = YES;
    NSURL *url = webView.URL;
    if (!url || !([url.scheme isEqualToString:@"http"] || [url.scheme isEqualToString:@"https"])) {
        [self updateNavButtons];
        return;
    }
    NSString *s = url.absoluteString;
    if (s) _tabURLs[_activeTab] = s;
    if (webView.title.length > 0) _tabTitles[_activeTab] = webView.title;
    if (!_omnibox.isFirstResponder) _omnibox.text = [self prettyUrlString:s];
    [self recordHistoryURL:s title:_tabTitles[_activeTab]];
    [self updateTabsList];
    [self updateNavButtons];
}

- (void)webView:(WKWebView *)webView didFailNavigation:(WKNavigation *)navigation withError:(NSError *)error {
    _progressView.hidden = YES;
    [self updateNavButtons];
}

- (void)webView:(WKWebView *)webView didFailProvisionalNavigation:(WKNavigation *)navigation withError:(NSError *)error {
    _progressView.hidden = YES;
    [self updateNavButtons];
}

- (void)webView:(WKWebView *)webView
    decidePolicyForNavigationAction:(WKNavigationAction *)navigationAction
                    decisionHandler:(void (^)(WKNavigationActionPolicy))decisionHandler {
    NSURL *url = navigationAction.request.URL;
    if (!url) {
        decisionHandler(WKNavigationActionPolicyAllow);
        return;
    }
    NSString *scheme = url.scheme.lowercaseString ?: @"";
    if ([@[@"http", @"https", @"about", @"data", @"blob"] containsObject:scheme]) {
        if (navigationAction.shouldPerformDownload &&
            ([scheme isEqualToString:@"http"] || [scheme isEqualToString:@"https"])) {
            decisionHandler(WKNavigationActionPolicyDownload);
            return;
        }
        decisionHandler(WKNavigationActionPolicyAllow);
        return;
    }
    if ([scheme isEqualToString:@"javascript"]) {
        decisionHandler(WKNavigationActionPolicyCancel);
        return;
    }
    [[UIApplication sharedApplication] openURL:url options:@{} completionHandler:nil];
    decisionHandler(WKNavigationActionPolicyCancel);
}

- (void)webView:(WKWebView *)webView
    decidePolicyForNavigationResponse:(WKNavigationResponse *)navigationResponse
                      decisionHandler:(void (^)(WKNavigationResponsePolicy))decisionHandler {
    if (!navigationResponse.isForMainFrame) {
        decisionHandler(WKNavigationResponsePolicyAllow);
        return;
    }
    if (!navigationResponse.canShowMIMEType) {
        decisionHandler(WKNavigationResponsePolicyDownload);
        return;
    }
    NSURLResponse *response = navigationResponse.response;
    if ([response isKindOfClass:[NSHTTPURLResponse class]]) {
        NSDictionary *headers = ((NSHTTPURLResponse *)response).allHeaderFields;
        for (id key in headers) {
            if ([[key description].lowercaseString isEqualToString:@"content-disposition"]) {
                NSString *value = [headers[key] description].lowercaseString;
                if ([value containsString:@"attachment"]) {
                    decisionHandler(WKNavigationResponsePolicyDownload);
                    return;
                }
            }
        }
    }
    decisionHandler(WKNavigationResponsePolicyAllow);
}

- (void)webView:(WKWebView *)webView
    navigationAction:(WKNavigationAction *)navigationAction
       didBecomeDownload:(WKDownload *)download {
    download.delegate = self;
}

- (void)webView:(WKWebView *)webView
    navigationResponse:(WKNavigationResponse *)navigationResponse
         didBecomeDownload:(WKDownload *)download {
    download.delegate = self;
}

/* MARK: - Downloads */

- (void)clearPendingDownloadTemp {
    if (_downloadTempURL) {
        [[NSFileManager defaultManager] removeItemAtURL:_downloadTempURL error:nil];
    }
    _downloadTempURL = nil;
    _downloadName = nil;
}

- (void)download:(WKDownload *)download
    decideDestinationUsingResponse:(NSURLResponse *)response
                 suggestedFilename:(NSString *)suggestedFilename
               completionHandler:(void (^)(NSURL *destination))completionHandler {
    NSString *name = suggestedFilename.length > 0 ? suggestedFilename : @"download";
    NSMutableCharacterSet *bad = [[NSCharacterSet characterSetWithCharactersInString:@"/\\:*?\"<>|"] mutableCopy];
    [bad formUnionWithCharacterSet:[NSCharacterSet controlCharacterSet]];
    name = [[name componentsSeparatedByCharactersInSet:bad] componentsJoinedByString:@"_"];
    if (name.length == 0) name = @"download";

    NSString *dir = [NSTemporaryDirectory() stringByAppendingPathComponent:@"OpenBrowserDownloads"];
    [[NSFileManager defaultManager] createDirectoryAtPath:dir
                              withIntermediateDirectories:YES
                                               attributes:nil
                                                    error:nil];
    NSURL *destination = [NSURL fileURLWithPath:[dir stringByAppendingPathComponent:name]];
    [[NSFileManager defaultManager] removeItemAtURL:destination error:nil];
    _downloadTempURL = destination;
    _downloadName = name;
    completionHandler(destination);
}

- (void)downloadDidFinish:(WKDownload *)download {
    NSURL *fileURL = _downloadTempURL;
    if (!fileURL) return;
    dispatch_async(dispatch_get_main_queue(), ^{
        UIDocumentPickerViewController *picker =
            [[UIDocumentPickerViewController alloc] initForExportingURLs:@[fileURL] asCopy:YES];
        picker.delegate = self;
        [self presentViewController:picker animated:YES completion:nil];
    });
}

- (void)download:(WKDownload *)download didFailWithError:(NSError *)error resumeData:(NSData *)resumeData {
    [self clearPendingDownloadTemp];
    dispatch_async(dispatch_get_main_queue(), ^{
        [self toast:@"Не удалось скачать файл"];
    });
}

- (void)documentPicker:(UIDocumentPickerViewController *)controller didPickDocumentsAtURLs:(NSArray<NSURL *> *)urls {
    NSString *savedName = urls.firstObject.lastPathComponent ?: _downloadName ?: @"файл";
    [self clearPendingDownloadTemp];
    dispatch_async(dispatch_get_main_queue(), ^{
        [self toast:[NSString stringWithFormat:@"Сохранено: %@", savedName]];
    });
}

- (void)documentPickerWasCancelled:(UIDocumentPickerViewController *)controller {
    [self clearPendingDownloadTemp];
}

- (WKWebView *)webView:(WKWebView *)webView
    createWebViewWithConfiguration:(WKWebViewConfiguration *)configuration
               forNavigationAction:(WKNavigationAction *)navigationAction
                    windowFeatures:(WKWindowFeatures *)windowFeatures {
    if (navigationAction.targetFrame == nil) {
        NSURL *url = navigationAction.request.URL;
        NSString *scheme = url.scheme.lowercaseString ?: @"";
        if ([scheme isEqualToString:@"http"] || [scheme isEqualToString:@"https"]) {
            [webView loadRequest:navigationAction.request];
        }
    }
    return nil;
}

@end

/* ------------------------------------------------------------------ */
/* App delegate and entry point                                        */
/* ------------------------------------------------------------------ */

@interface AppDelegate : UIResponder <UIApplicationDelegate>
@property (strong, nonatomic) UIWindow *window;
@end

@implementation AppDelegate

- (BOOL)application:(UIApplication *)application didFinishLaunchingWithOptions:(NSDictionary *)launchOptions {
    self.window = [[UIWindow alloc] initWithFrame:UIScreen.mainScreen.bounds];
    self.window.backgroundColor = C_BG;
    self.window.rootViewController = [[BrowserViewController alloc] init];
    [self.window makeKeyAndVisible];
    return YES;
}

@end

int main(int argc, char *argv[]) {
    @autoreleasepool {
        return UIApplicationMain(argc, argv, nil, NSStringFromClass([AppDelegate class]));
    }
}
