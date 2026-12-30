import UIKit
import WebKit

private enum Palette {
    static let bg = UIColor(hex: 0x0B0D12)
    static let bar = UIColor(hex: 0x121521)
    static let field = UIColor(hex: 0x1D2233)
    static let card = UIColor(hex: 0x161A27)
    static let text = UIColor(hex: 0xF2F4FF)
    static let muted = UIColor(hex: 0x9AA3C0)
    static let accent = UIColor(hex: 0x8F7BFF)
    static let selected = UIColor(hex: 0x8F7BFF).withAlphaComponent(0.22)
}

private struct BrowserTab {
    var url: String = ""
    var title: String = "Новая вкладка"
}

final class QuickLinkButton: UIControl {
    let linkURL: String

    init(title: String, badge: String, color: UIColor, url: String) {
        self.linkURL = url
        super.init(frame: .zero)
        translatesAutoresizingMaskIntoConstraints = false

        let circle = UILabel()
        circle.text = badge
        circle.textColor = .white
        circle.font = .systemFont(ofSize: badge.count > 1 ? 15 : 19, weight: .bold)
        circle.textAlignment = .center
        circle.backgroundColor = color
        circle.layer.cornerRadius = 25
        circle.layer.masksToBounds = true
        circle.translatesAutoresizingMaskIntoConstraints = false
        NSLayoutConstraint.activate([
            circle.widthAnchor.constraint(equalToConstant: 50),
            circle.heightAnchor.constraint(equalToConstant: 50)
        ])

        let caption = UILabel()
        caption.text = title
        caption.textColor = Palette.muted
        caption.font = .systemFont(ofSize: 12, weight: .medium)
        caption.textAlignment = .center
        caption.lineBreakMode = .byTruncatingTail

        let stack = UIStackView(arrangedSubviews: [circle, caption])
        stack.axis = .vertical
        stack.alignment = .center
        stack.spacing = 6
        stack.translatesAutoresizingMaskIntoConstraints = false
        stack.isUserInteractionEnabled = false
        addSubview(stack)

        NSLayoutConstraint.activate([
            heightAnchor.constraint(equalToConstant: 82),
            stack.topAnchor.constraint(equalTo: topAnchor),
            stack.centerXAnchor.constraint(equalTo: centerXAnchor),
            stack.leadingAnchor.constraint(greaterThanOrEqualTo: leadingAnchor),
            stack.trailingAnchor.constraint(lessThanOrEqualTo: trailingAnchor)
        ])
    }

    required init?(coder: NSCoder) {
        fatalError("init(coder:) has not been implemented")
    }

    override var isHighlighted: Bool {
        didSet { alpha = isHighlighted ? 0.55 : 1.0 }
    }
}

final class BrowserViewController: UIViewController, WKNavigationDelegate, WKUIDelegate, UITextFieldDelegate {

    private let engines: [(key: String, label: String, url: String)] = [
        ("google", "Google", "https://www.google.com/search?q="),
        ("yandex", "Яндекс", "https://yandex.ru/search/?text="),
        ("duckduckgo", "DuckDuckGo", "https://duckduckgo.com/?q="),
        ("bing", "Bing", "https://www.bing.com/search?q=")
    ]

    private var tabs: [BrowserTab] = [BrowserTab()]
    private var activeTab = 0
    private var newTabVisible = true
    private var leftOpen = false
    private var rightOpen = false
    private let drawerWidth: CGFloat = min(320, UIScreen.main.bounds.width * 0.84)

    private var webView: WKWebView!
    private var progressView: UIProgressView!
    private var progressObservation: NSKeyValueObservation?
    private var topBar: UIView!
    private var bottomBar: UIView!
    private var omnibox: UITextField!
    private var newTabOverlay: UIScrollView!
    private var ntSearch: UITextField!
    private var backButton: UIButton!
    private var forwardButton: UIButton!
    private var tabsCountLabel: UILabel!
    private var scrim: UIControl!
    private var leftDrawer: UIView!
    private var rightDrawer: UIView!
    private var tabsStack: UIStackView!

    override var preferredStatusBarStyle: UIStatusBarStyle { .lightContent }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = Palette.bg
        buildWebView()
        buildTopBar()
        buildBottomBar()
        buildNewTabOverlay()
        buildScrimAndDrawers()
        activateMainConstraints()
        showNewTab()
        updateNavButtons()
    }

    /* MARK: - WebView */

    private func buildWebView() {
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .default()
        config.defaultWebpagePreferences.allowsContentJavaScript = true

        let wv = WKWebView(frame: .zero, configuration: config)
        wv.translatesAutoresizingMaskIntoConstraints = false
        wv.navigationDelegate = self
        wv.uiDelegate = self
        wv.allowsBackForwardNavigationGestures = true
        wv.backgroundColor = Palette.bg
        wv.isOpaque = false
        wv.scrollView.backgroundColor = Palette.bg
        wv.scrollView.keyboardDismissMode = .onDrag
        view.addSubview(wv)
        webView = wv

        progressView = UIProgressView(progressViewStyle: .bar)
        progressView.translatesAutoresizingMaskIntoConstraints = false
        progressView.progressTintColor = Palette.accent
        progressView.trackTintColor = .clear
        progressView.isHidden = true
        view.addSubview(progressView)

        progressObservation = wv.observe(\.estimatedProgress, options: [.new]) { [weak self] view, _ in
            let value = Float(view.estimatedProgress)
            DispatchQueue.main.async {
                guard let self = self else { return }
                self.progressView.progress = value
                self.progressView.isHidden = self.newTabVisible || value >= 0.999
            }
        }
    }

    /* MARK: - Top bar */

    private func iconButton(_ systemName: String, action: Selector) -> UIButton {
        let button = UIButton(type: .system)
        let config = UIImage.SymbolConfiguration(pointSize: 19, weight: .medium)
        button.setImage(UIImage(systemName: systemName, withConfiguration: config), for: .normal)
        button.tintColor = Palette.text
        button.translatesAutoresizingMaskIntoConstraints = false
        button.addTarget(self, action: action, for: .touchUpInside)
        return button
    }

    private func makeSearchField(placeholder: String, height: CGFloat, radius: CGFloat) -> UITextField {
        let field = UITextField()
        field.translatesAutoresizingMaskIntoConstraints = false
        field.backgroundColor = Palette.field
        field.layer.cornerRadius = radius
        field.layer.masksToBounds = true
        field.textColor = Palette.text
        field.tintColor = Palette.accent
        field.font = .systemFont(ofSize: 15)
        field.attributedPlaceholder = NSAttributedString(
            string: placeholder,
            attributes: [.foregroundColor: Palette.muted]
        )
        field.returnKeyType = .go
        field.keyboardType = .webSearch
        field.autocorrectionType = .no
        field.autocapitalizationType = .none
        field.spellCheckingType = .no
        field.delegate = self

        let icon = UIImageView(image: UIImage(
            systemName: "magnifyingglass",
            withConfiguration: UIImage.SymbolConfiguration(pointSize: 15, weight: .medium)
        ))
        icon.tintColor = Palette.muted
        let wrap = UIView(frame: CGRect(x: 0, y: 0, width: 38, height: height))
        icon.frame = CGRect(x: 13, y: (height - 20) / 2, width: 20, height: 20)
        wrap.addSubview(icon)
        field.leftView = wrap
        field.leftViewMode = .always
        field.heightAnchor.constraint(equalToConstant: height).isActive = true
        return field
    }

    private func buildTopBar() {
        let bar = UIView()
        bar.translatesAutoresizingMaskIntoConstraints = false
        bar.backgroundColor = Palette.bar
        view.addSubview(bar)
        topBar = bar

        let menu = iconButton("line.3.horizontal", action: #selector(menuTapped))
        bar.addSubview(menu)

        let field = makeSearchField(placeholder: "Поиск или адрес", height: 42, radius: 21)
        bar.addSubview(field)
        omnibox = field

        NSLayoutConstraint.activate([
            bar.topAnchor.constraint(equalTo: view.safeAreaLayoutGuide.topAnchor),
            bar.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            bar.trailingAnchor.constraint(equalTo: view.trailingAnchor),
            bar.heightAnchor.constraint(equalToConstant: 56),
            menu.leadingAnchor.constraint(equalTo: bar.leadingAnchor, constant: 6),
            menu.centerYAnchor.constraint(equalTo: bar.centerYAnchor),
            menu.widthAnchor.constraint(equalToConstant: 44),
            menu.heightAnchor.constraint(equalToConstant: 44),
            field.leadingAnchor.constraint(equalTo: menu.trailingAnchor, constant: 2),
            field.trailingAnchor.constraint(equalTo: bar.trailingAnchor, constant: -10),
            field.centerYAnchor.constraint(equalTo: bar.centerYAnchor),
            field.heightAnchor.constraint(equalToConstant: 42)
        ])
    }

    /* MARK: - Bottom bar */

    private func buildBottomBar() {
        let bar = UIView()
        bar.translatesAutoresizingMaskIntoConstraints = false
        bar.backgroundColor = Palette.bar
        view.addSubview(bar)
        bottomBar = bar

        backButton = iconButton("chevron.left", action: #selector(backTapped))
        forwardButton = iconButton("chevron.right", action: #selector(forwardTapped))
        let reloadButton = iconButton("arrow.clockwise", action: #selector(reloadTapped))
        let homeButton = iconButton("house", action: #selector(homeTapped))

        let tabsWrap = UIView()
        tabsWrap.translatesAutoresizingMaskIntoConstraints = false
        let tabsButton = iconButton("square.on.square", action: #selector(tabsTapped))
        tabsWrap.addSubview(tabsButton)

        tabsCountLabel = UILabel()
        tabsCountLabel.translatesAutoresizingMaskIntoConstraints = false
        tabsCountLabel.textColor = Palette.accent
        tabsCountLabel.font = .systemFont(ofSize: 11, weight: .bold)
        tabsCountLabel.textAlignment = .center
        tabsWrap.addSubview(tabsCountLabel)

        NSLayoutConstraint.activate([
            tabsWrap.heightAnchor.constraint(equalToConstant: 46),
            tabsButton.centerXAnchor.constraint(equalTo: tabsWrap.centerXAnchor),
            tabsButton.centerYAnchor.constraint(equalTo: tabsWrap.centerYAnchor),
            tabsButton.widthAnchor.constraint(equalToConstant: 44),
            tabsButton.heightAnchor.constraint(equalToConstant: 44),
            tabsCountLabel.topAnchor.constraint(equalTo: tabsWrap.topAnchor, constant: 3),
            tabsCountLabel.trailingAnchor.constraint(equalTo: tabsWrap.trailingAnchor, constant: -8),
            tabsCountLabel.widthAnchor.constraint(greaterThanOrEqualToConstant: 10)
        ])

        let stack = UIStackView(arrangedSubviews: [backButton, forwardButton, reloadButton, homeButton, tabsWrap])
        stack.translatesAutoresizingMaskIntoConstraints = false
        stack.axis = .horizontal
        stack.distribution = .fillEqually
        stack.alignment = .center
        bar.addSubview(stack)

        NSLayoutConstraint.activate([
            bar.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            bar.trailingAnchor.constraint(equalTo: view.trailingAnchor),
            bar.bottomAnchor.constraint(equalTo: view.bottomAnchor),
            bar.topAnchor.constraint(equalTo: view.safeAreaLayoutGuide.bottomAnchor, constant: -54),
            stack.topAnchor.constraint(equalTo: bar.topAnchor),
            stack.leadingAnchor.constraint(equalTo: bar.leadingAnchor),
            stack.trailingAnchor.constraint(equalTo: bar.trailingAnchor),
            stack.bottomAnchor.constraint(equalTo: view.safeAreaLayoutGuide.bottomAnchor)
        ])
    }

    private func activateMainConstraints() {
        NSLayoutConstraint.activate([
            webView.topAnchor.constraint(equalTo: topBar.bottomAnchor),
            webView.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            webView.trailingAnchor.constraint(equalTo: view.trailingAnchor),
            webView.bottomAnchor.constraint(equalTo: bottomBar.topAnchor),
            progressView.topAnchor.constraint(equalTo: topBar.bottomAnchor),
            progressView.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            progressView.trailingAnchor.constraint(equalTo: view.trailingAnchor),
            progressView.heightAnchor.constraint(equalToConstant: 2)
        ])
    }

    /* MARK: - New tab overlay */

    private func buildNewTabOverlay() {
        let scroll = UIScrollView()
        scroll.translatesAutoresizingMaskIntoConstraints = false
        scroll.backgroundColor = Palette.bg
        scroll.alwaysBounceVertical = true
        view.addSubview(scroll)
        newTabOverlay = scroll

        let content = UIStackView()
        content.translatesAutoresizingMaskIntoConstraints = false
        content.axis = .vertical
        content.alignment = .center
        content.spacing = 10
        scroll.addSubview(content)

        let logo = UIImageView(image: UIImage(named: "logo") ?? UIImage(named: "logo.png"))
        logo.contentMode = .scaleAspectFit
        logo.translatesAutoresizingMaskIntoConstraints = false
        logo.widthAnchor.constraint(equalToConstant: 92).isActive = true
        logo.heightAnchor.constraint(equalToConstant: 92).isActive = true

        let brand = UILabel()
        brand.text = "OPEN"
        brand.textColor = Palette.text
        brand.font = UIFont(name: "Michroma-Regular", size: 30) ?? UIFont.systemFont(ofSize: 30, weight: .heavy)

        let subtitle = UILabel()
        subtitle.text = "Поиск, вкладки, история и закладки"
        subtitle.textColor = Palette.muted
        subtitle.font = .systemFont(ofSize: 13)
        subtitle.textAlignment = .center

        let search = makeSearchField(placeholder: "Введите в поиск…", height: 52, radius: 26)
        search.font = .systemFont(ofSize: 16)
        ntSearch = search

        let grid = UIStackView()
        grid.translatesAutoresizingMaskIntoConstraints = false
        grid.axis = .vertical
        grid.spacing = 10
        grid.alignment = .fill

        let links: [(String, String, UInt32, String)] = [
            ("Google", "G", 0x4285F4, "https://www.google.com"),
            ("YouTube", "Y", 0xFF0033, "https://m.youtube.com"),
            ("Яндекс", "Я", 0xFC3F1D, "https://ya.ru"),
            ("ВКонтакте", "VK", 0x0077FF, "https://m.vk.com"),
            ("GitHub", "GH", 0x6E7681, "https://github.com"),
            ("Википедия", "W", 0x8A8A8A, "https://ru.m.wikipedia.org"),
            ("Telegram", "TG", 0x2AABEE, "https://web.telegram.org"),
            ("AI Чат", "AI", 0x10A37F, "https://chatgpt.com")
        ]

        for rowIndex in 0..<2 {
            let row = UIStackView()
            row.axis = .horizontal
            row.spacing = 8
            row.distribution = .fillEqually
            row.alignment = .fill
            for colIndex in 0..<4 {
                let item = links[rowIndex * 4 + colIndex]
                let button = QuickLinkButton(
                    title: item.0,
                    badge: item.1,
                    color: UIColor(hex: item.2),
                    url: item.3
                )
                button.addTarget(self, action: #selector(quickLinkTapped(_:)), for: .touchUpInside)
                row.addArrangedSubview(button)
            }
            grid.addArrangedSubview(row)
        }

        content.addArrangedSubview(logo)
        content.addArrangedSubview(brand)
        content.addArrangedSubview(subtitle)
        content.addArrangedSubview(search)
        content.addArrangedSubview(grid)
        content.setCustomSpacing(4, after: logo)
        content.setCustomSpacing(4, after: brand)
        content.setCustomSpacing(26, after: subtitle)
        content.setCustomSpacing(26, after: search)

        NSLayoutConstraint.activate([
            scroll.topAnchor.constraint(equalTo: topBar.bottomAnchor),
            scroll.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            scroll.trailingAnchor.constraint(equalTo: view.trailingAnchor),
            scroll.bottomAnchor.constraint(equalTo: bottomBar.topAnchor),
            content.topAnchor.constraint(equalTo: scroll.contentLayoutGuide.topAnchor, constant: 44),
            content.bottomAnchor.constraint(equalTo: scroll.contentLayoutGuide.bottomAnchor, constant: -24),
            content.leadingAnchor.constraint(equalTo: scroll.contentLayoutGuide.leadingAnchor),
            content.trailingAnchor.constraint(equalTo: scroll.contentLayoutGuide.trailingAnchor),
            content.widthAnchor.constraint(equalTo: scroll.frameLayoutGuide.widthAnchor),
            search.widthAnchor.constraint(equalTo: content.widthAnchor, constant: -44),
            grid.widthAnchor.constraint(equalTo: content.widthAnchor, constant: -44)
        ])
    }

    /* MARK: - Drawers */

    private func buildScrimAndDrawers() {
        scrim = UIControl()
        scrim.translatesAutoresizingMaskIntoConstraints = false
        scrim.backgroundColor = UIColor(white: 0, alpha: 0.6)
        scrim.alpha = 0
        scrim.isHidden = true
        scrim.addTarget(self, action: #selector(scrimTapped), for: .touchUpInside)
        view.addSubview(scrim)

        /* left drawer: menu */
        let left = UIView()
        left.translatesAutoresizingMaskIntoConstraints = false
        left.backgroundColor = Palette.card
        left.layer.shadowColor = UIColor.black.cgColor
        left.layer.shadowOpacity = 0.35
        left.layer.shadowRadius = 12
        left.layer.shadowOffset = CGSize(width: 2, height: 0)
        view.addSubview(left)
        leftDrawer = left

        let leftStack = UIStackView()
        leftStack.translatesAutoresizingMaskIntoConstraints = false
        leftStack.axis = .vertical
        leftStack.alignment = .fill
        leftStack.spacing = 2
        left.addSubview(leftStack)

        let header = UIStackView()
        header.axis = .horizontal
        header.alignment = .center
        header.spacing = 12
        header.isLayoutMarginsRelativeArrangement = true
        header.layoutMargins = UIEdgeInsets(top: 14, left: 20, bottom: 16, right: 16)

        let logo = UIImageView(image: UIImage(named: "logo") ?? UIImage(named: "logo.png"))
        logo.contentMode = .scaleAspectFit
        logo.translatesAutoresizingMaskIntoConstraints = false
        logo.widthAnchor.constraint(equalToConstant: 40).isActive = true
        logo.heightAnchor.constraint(equalToConstant: 40).isActive = true

        let brand = UILabel()
        brand.text = "OPEN"
        brand.textColor = Palette.text
        brand.font = UIFont(name: "Michroma-Regular", size: 20) ?? UIFont.systemFont(ofSize: 20, weight: .heavy)

        header.addArrangedSubview(logo)
        header.addArrangedSubview(brand)

        leftStack.addArrangedSubview(header)
        leftStack.addArrangedSubview(menuRow("plus", "Новая вкладка", #selector(newTabTapped)))
        leftStack.addArrangedSubview(menuRow("clock.arrow.circlepath", "История", #selector(historyTapped)))
        leftStack.addArrangedSubview(menuRow("bookmark", "Закладки", #selector(bookmarksTapped)))
        leftStack.addArrangedSubview(menuRow("star", "Добавить в закладки", #selector(toggleBookmarkTapped)))
        leftStack.addArrangedSubview(dividerView())
        leftStack.addArrangedSubview(menuRow("gearshape", "Настройки", #selector(settingsTapped)))
        leftStack.addArrangedSubview(menuRow("info.circle", "О программе", #selector(aboutTapped)))

        let footer = UILabel()
        footer.translatesAutoresizingMaskIntoConstraints = false
        footer.text = "Open Browser Mobile 1.0.0"
        footer.textColor = Palette.muted
        footer.font = .systemFont(ofSize: 12)
        left.addSubview(footer)

        /* right drawer: tabs */
        let right = UIView()
        right.translatesAutoresizingMaskIntoConstraints = false
        right.backgroundColor = Palette.card
        right.layer.shadowColor = UIColor.black.cgColor
        right.layer.shadowOpacity = 0.35
        right.layer.shadowRadius = 12
        right.layer.shadowOffset = CGSize(width: -2, height: 0)
        view.addSubview(right)
        rightDrawer = right

        let rightHeader = UIStackView()
        rightHeader.translatesAutoresizingMaskIntoConstraints = false
        rightHeader.axis = .horizontal
        rightHeader.alignment = .center
        rightHeader.spacing = 8
        rightHeader.isLayoutMarginsRelativeArrangement = true
        rightHeader.layoutMargins = UIEdgeInsets(top: 18, left: 18, bottom: 10, right: 12)

        let tabsTitle = UILabel()
        tabsTitle.text = "Вкладки"
        tabsTitle.textColor = Palette.text
        tabsTitle.font = .systemFont(ofSize: 19, weight: .bold)

        let headerSpacer = UIView()
        headerSpacer.setContentHuggingPriority(.defaultLow, for: .horizontal)
        headerSpacer.setContentCompressionResistancePriority(.defaultLow, for: .horizontal)

        let addButton = UIButton(type: .system)
        addButton.setTitle("+ Новая", for: .normal)
        addButton.setTitleColor(Palette.accent, for: .normal)
        addButton.titleLabel?.font = .systemFont(ofSize: 14, weight: .bold)
        addButton.addTarget(self, action: #selector(newTabTapped), for: .touchUpInside)

        rightHeader.addArrangedSubview(tabsTitle)
        rightHeader.addArrangedSubview(headerSpacer)
        rightHeader.addArrangedSubview(addButton)
        right.addSubview(rightHeader)

        let tabsScroll = UIScrollView()
        tabsScroll.translatesAutoresizingMaskIntoConstraints = false
        right.addSubview(tabsScroll)

        tabsStack = UIStackView()
        tabsStack.translatesAutoresizingMaskIntoConstraints = false
        tabsStack.axis = .vertical
        tabsStack.alignment = .fill
        tabsStack.spacing = 6
        tabsScroll.addSubview(tabsStack)

        NSLayoutConstraint.activate([
            scrim.topAnchor.constraint(equalTo: view.topAnchor),
            scrim.bottomAnchor.constraint(equalTo: view.bottomAnchor),
            scrim.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            scrim.trailingAnchor.constraint(equalTo: view.trailingAnchor),

            left.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            left.topAnchor.constraint(equalTo: view.topAnchor),
            left.bottomAnchor.constraint(equalTo: view.bottomAnchor),
            left.widthAnchor.constraint(equalToConstant: drawerWidth),

            leftStack.topAnchor.constraint(equalTo: left.topAnchor, constant: 28),
            leftStack.leadingAnchor.constraint(equalTo: left.leadingAnchor),
            leftStack.trailingAnchor.constraint(equalTo: left.trailingAnchor),
            footer.leadingAnchor.constraint(equalTo: left.leadingAnchor, constant: 22),
            footer.bottomAnchor.constraint(equalTo: left.safeAreaLayoutGuide.bottomAnchor, constant: -14),

            right.trailingAnchor.constraint(equalTo: view.trailingAnchor),
            right.topAnchor.constraint(equalTo: view.topAnchor),
            right.bottomAnchor.constraint(equalTo: view.bottomAnchor),
            right.widthAnchor.constraint(equalToConstant: drawerWidth),

            rightHeader.topAnchor.constraint(equalTo: right.topAnchor, constant: 24),
            rightHeader.leadingAnchor.constraint(equalTo: right.leadingAnchor),
            rightHeader.trailingAnchor.constraint(equalTo: right.trailingAnchor),

            tabsScroll.topAnchor.constraint(equalTo: rightHeader.bottomAnchor),
            tabsScroll.leadingAnchor.constraint(equalTo: right.leadingAnchor),
            tabsScroll.trailingAnchor.constraint(equalTo: right.trailingAnchor),
            tabsScroll.bottomAnchor.constraint(equalTo: right.bottomAnchor),

            tabsStack.topAnchor.constraint(equalTo: tabsScroll.contentLayoutGuide.topAnchor, constant: 6),
            tabsStack.leadingAnchor.constraint(equalTo: tabsScroll.contentLayoutGuide.leadingAnchor, constant: 10),
            tabsStack.trailingAnchor.constraint(equalTo: tabsScroll.contentLayoutGuide.trailingAnchor, constant: -10),
            tabsStack.bottomAnchor.constraint(equalTo: tabsScroll.contentLayoutGuide.bottomAnchor, constant: -16),
            tabsStack.widthAnchor.constraint(equalTo: tabsScroll.frameLayoutGuide.widthAnchor, constant: -20)
        ])

        leftDrawer.transform = CGAffineTransform(translationX: -drawerWidth, y: 0)
        leftDrawer.isHidden = true
        rightDrawer.transform = CGAffineTransform(translationX: drawerWidth, y: 0)
        rightDrawer.isHidden = true
    }

    private func menuRow(_ icon: String, _ title: String, _ action: Selector) -> UIButton {
        var config = UIButton.Configuration.plain()
        config.image = UIImage(
            systemName: icon,
            withConfiguration: UIImage.SymbolConfiguration(pointSize: 17, weight: .regular)
        )
        config.title = title
        config.imagePadding = 16
        config.imagePlacement = .leading
        config.contentInsets = NSDirectionalEdgeInsets(top: 0, leading: 20, bottom: 0, trailing: 16)
        config.baseForegroundColor = Palette.text
        config.titleTextAttributesTransformer = UIConfigurationTextAttributesTransformer { incoming in
            var outgoing = incoming
            outgoing.font = UIFont.systemFont(ofSize: 15, weight: .regular)
            return outgoing
        }
        let button = UIButton(configuration: config)
        button.contentHorizontalAlignment = .leading
        button.addTarget(self, action: action, for: .touchUpInside)
        button.heightAnchor.constraint(equalToConstant: 50).isActive = true
        return button
    }

    private func dividerView() -> UIView {
        let wrap = UIView()
        let line = UIView()
        line.translatesAutoresizingMaskIntoConstraints = false
        line.backgroundColor = UIColor.white.withAlphaComponent(0.08)
        wrap.addSubview(line)
        NSLayoutConstraint.activate([
            line.heightAnchor.constraint(equalToConstant: 1),
            line.leadingAnchor.constraint(equalTo: wrap.leadingAnchor, constant: 18),
            line.trailingAnchor.constraint(equalTo: wrap.trailingAnchor, constant: -18),
            line.topAnchor.constraint(equalTo: wrap.topAnchor, constant: 6),
            line.bottomAnchor.constraint(equalTo: wrap.bottomAnchor, constant: -6)
        ])
        return wrap
    }

    private func makeTabRow(index: Int, tab: BrowserTab) -> UIView {
        let row = UIView()
        row.translatesAutoresizingMaskIntoConstraints = false
        row.backgroundColor = index == activeTab ? Palette.selected : .clear
        row.layer.cornerRadius = 14

        var config = UIButton.Configuration.plain()
        config.title = tab.title.isEmpty ? "Новая вкладка" : tab.title
        config.subtitle = tab.url.isEmpty ? "Новая вкладка" : prettyUrl(tab.url)
        config.titleAlignment = .leading
        config.baseForegroundColor = Palette.text
        config.contentInsets = NSDirectionalEdgeInsets(top: 8, leading: 12, bottom: 8, trailing: 4)
        config.titleTextAttributesTransformer = UIConfigurationTextAttributesTransformer { incoming in
            var outgoing = incoming
            outgoing.font = UIFont.systemFont(ofSize: 14, weight: .semibold)
            return outgoing
        }
        config.subtitleTextAttributesTransformer = UIConfigurationTextAttributesTransformer { incoming in
            var outgoing = incoming
            outgoing.font = UIFont.systemFont(ofSize: 12, weight: .regular)
            outgoing.foregroundColor = Palette.muted
            return outgoing
        }

        let select = UIButton(configuration: config)
        select.translatesAutoresizingMaskIntoConstraints = false
        select.contentHorizontalAlignment = .leading
        select.tag = index
        select.addTarget(self, action: #selector(tabRowTapped(_:)), for: .touchUpInside)

        let close = UIButton(type: .system)
        close.translatesAutoresizingMaskIntoConstraints = false
        close.setImage(
            UIImage(systemName: "xmark", withConfiguration: UIImage.SymbolConfiguration(pointSize: 13, weight: .semibold)),
            for: .normal
        )
        close.tintColor = Palette.muted
        close.tag = index
        close.addTarget(self, action: #selector(tabCloseTapped(_:)), for: .touchUpInside)

        row.addSubview(select)
        row.addSubview(close)

        NSLayoutConstraint.activate([
            row.heightAnchor.constraint(greaterThanOrEqualToConstant: 58),
            select.leadingAnchor.constraint(equalTo: row.leadingAnchor),
            select.topAnchor.constraint(equalTo: row.topAnchor),
            select.bottomAnchor.constraint(equalTo: row.bottomAnchor),
            select.trailingAnchor.constraint(equalTo: close.leadingAnchor),
            close.trailingAnchor.constraint(equalTo: row.trailingAnchor, constant: -4),
            close.centerYAnchor.constraint(equalTo: row.centerYAnchor),
            close.widthAnchor.constraint(equalToConstant: 36),
            close.heightAnchor.constraint(equalToConstant: 36)
        ])
        return row
    }

    private func updateTabsList() {
        guard tabsStack != nil else { return }
        tabsStack.arrangedSubviews.forEach { $0.removeFromSuperview() }
        for (index, tab) in tabs.enumerated() {
            tabsStack.addArrangedSubview(makeTabRow(index: index, tab: tab))
        }
    }

    private func openLeftDrawer() {
        if rightOpen { closeRightInstant() }
        updateTabsList()
        leftOpen = true
        leftDrawer.isHidden = false
        scrim.isHidden = false
        scrim.alpha = 0
        UIView.animate(withDuration: 0.22) {
            self.leftDrawer.transform = .identity
            self.scrim.alpha = 1
        }
    }

    private func openRightDrawer() {
        if leftOpen { closeLeftInstant() }
        updateTabsList()
        rightOpen = true
        rightDrawer.isHidden = false
        scrim.isHidden = false
        scrim.alpha = 0
        UIView.animate(withDuration: 0.22) {
            self.rightDrawer.transform = .identity
            self.scrim.alpha = 1
        }
    }

    private func closeLeftInstant() {
        leftOpen = false
        leftDrawer.layer.removeAllAnimations()
        leftDrawer.transform = CGAffineTransform(translationX: -drawerWidth, y: 0)
        leftDrawer.isHidden = true
    }

    private func closeRightInstant() {
        rightOpen = false
        rightDrawer.layer.removeAllAnimations()
        rightDrawer.transform = CGAffineTransform(translationX: drawerWidth, y: 0)
        rightDrawer.isHidden = true
    }

    private func closeDrawers() {
        let wasOpen = leftOpen || rightOpen
        leftOpen = false
        rightOpen = false
        guard wasOpen else { return }
        UIView.animate(withDuration: 0.2, animations: {
            self.leftDrawer.transform = CGAffineTransform(translationX: -self.drawerWidth, y: 0)
            self.rightDrawer.transform = CGAffineTransform(translationX: self.drawerWidth, y: 0)
            self.scrim.alpha = 0
        }, completion: { _ in
            if !self.leftOpen { self.leftDrawer.isHidden = true }
            if !self.rightOpen { self.rightDrawer.isHidden = true }
            if !self.leftOpen && !self.rightOpen { self.scrim.isHidden = true }
        })
    }

    /* MARK: - Tabs and navigation */

    private func currentURL() -> URL? {
        if !newTabVisible, let url = webView.url, url.scheme == "http" || url.scheme == "https" {
            return url
        }
        let tab = tabs[activeTab]
        if !tab.url.isEmpty { return URL(string: tab.url) }
        return nil
    }

    private func showNewTab() {
        newTabVisible = true
        newTabOverlay.isHidden = false
        webView.isHidden = true
        progressView.isHidden = true
        omnibox.text = ""
        omnibox.resignFirstResponder()
        updateTabsList()
        updateNavButtons()
    }

    private func navigate(to raw: String) {
        guard let urlString = resolveInput(raw), let url = URL(string: urlString) else { return }
        view.endEditing(true)
        closeDrawers()
        tabs[activeTab].url = urlString
        tabs[activeTab].title = prettyUrl(urlString)
        newTabVisible = false
        newTabOverlay.isHidden = true
        webView.isHidden = false
        omnibox.resignFirstResponder()
        omnibox.text = prettyUrl(urlString)
        webView.load(URLRequest(url: url))
        updateTabsList()
        updateNavButtons()
    }

    private func goHome() {
        tabs[activeTab].url = ""
        tabs[activeTab].title = "Новая вкладка"
        webView.stopLoading()
        if let blank = URL(string: "about:blank") {
            webView.load(URLRequest(url: blank))
        }
        showNewTab()
        updateTabsList()
    }

    private func newTab() {
        tabs.append(BrowserTab())
        activeTab = tabs.count - 1
        webView.stopLoading()
        if let blank = URL(string: "about:blank") {
            webView.load(URLRequest(url: blank))
        }
        showNewTab()
    }

    private func switchTab(_ index: Int) {
        guard index >= 0, index < tabs.count, index != activeTab else { return }
        activeTab = index
        let tab = tabs[index]
        if tab.url.isEmpty {
            webView.stopLoading()
            if let blank = URL(string: "about:blank") {
                webView.load(URLRequest(url: blank))
            }
            showNewTab()
            return
        }
        newTabVisible = false
        newTabOverlay.isHidden = true
        webView.isHidden = false
        omnibox.text = prettyUrl(tab.url)
        webView.stopLoading()
        if let url = URL(string: tab.url) {
            webView.load(URLRequest(url: url))
        }
        updateTabsList()
        updateNavButtons()
    }

    private func closeTab(_ index: Int) {
        guard index >= 0, index < tabs.count else { return }
        if tabs.count == 1 {
            tabs[0].url = ""
            tabs[0].title = "Новая вкладка"
            webView.stopLoading()
            if let blank = URL(string: "about:blank") {
                webView.load(URLRequest(url: blank))
            }
            showNewTab()
            return
        }
        tabs.remove(at: index)
        if index < activeTab {
            activeTab -= 1
        } else if index == activeTab {
            activeTab = min(activeTab, tabs.count - 1)
            let tab = tabs[activeTab]
            if tab.url.isEmpty {
                webView.stopLoading()
                if let blank = URL(string: "about:blank") {
                    webView.load(URLRequest(url: blank))
                }
                showNewTab()
            } else {
                newTabVisible = false
                newTabOverlay.isHidden = true
                webView.isHidden = false
                omnibox.text = prettyUrl(tab.url)
                webView.stopLoading()
                if let url = URL(string: tab.url) {
                    webView.load(URLRequest(url: url))
                }
            }
        }
        updateTabsList()
        updateNavButtons()
    }

    private func updateNavButtons() {
        let canBack = !newTabVisible && webView.canGoBack
        let canForward = !newTabVisible && webView.canGoForward
        backButton.isEnabled = canBack
        backButton.alpha = canBack ? 1.0 : 0.35
        forwardButton.isEnabled = canForward
        forwardButton.alpha = canForward ? 1.0 : 0.35
        tabsCountLabel.text = "\(tabs.count)"
    }

    /* MARK: - URL helpers */

    private func engineKey() -> String {
        let key = UserDefaults.standard.string(forKey: "engine") ?? "google"
        return engines.contains(where: { $0.key == key }) ? key : "google"
    }

    private func engineUrl(_ query: String) -> String {
        let key = engineKey()
        let base = engines.first(where: { $0.key == key })?.url ?? engines[0].url
        let encoded = query.addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed) ?? query
        return base + encoded
    }

    private func resolveInput(_ raw: String) -> String? {
        let q = raw.trimmingCharacters(in: .whitespacesAndNewlines)
        if q.isEmpty { return nil }
        let lower = q.lowercased()
        if lower.hasPrefix("http://") || lower.hasPrefix("https://") { return q }
        let looksLikeHost = !q.contains(" ")
            && q.range(of: "^[\\w.-]+(:\\d+)?(/.*)?$", options: .regularExpression) != nil
            && (q.contains(".") || lower.hasPrefix("localhost"))
        if looksLikeHost { return "https://" + q }
        if lower.range(of: "^[a-z][a-z0-9+.-]*:.*", options: .regularExpression) != nil {
            toast("Ссылка не поддерживается")
            return nil
        }
        return engineUrl(q)
    }

    private func prettyUrl(_ url: String) -> String {
        var s = url
        if s.hasPrefix("https://") {
            s.removeFirst("https://".count)
        } else if s.hasPrefix("http://") {
            s.removeFirst("http://".count)
        }
        if s.hasSuffix("/") { s.removeLast() }
        return s
    }

    private func prettyUrl(_ url: URL) -> String {
        return prettyUrl(url.absoluteString)
    }

    /* MARK: - History and bookmarks */

    private func loadHistory() -> [[String: Any]] {
        return UserDefaults.standard.array(forKey: "history") as? [[String: Any]] ?? []
    }

    private func recordHistory(url: String, title: String) {
        guard url.hasPrefix("http://") || url.hasPrefix("https://") else { return }
        var items = loadHistory().filter { ($0["u"] as? String) != url }
        items.insert(["u": url, "t": title.isEmpty ? prettyUrl(url) : title], at: 0)
        if items.count > 200 { items = Array(items.prefix(200)) }
        UserDefaults.standard.set(items, forKey: "history")
    }

    private func loadBookmarks() -> [[String: Any]] {
        return UserDefaults.standard.array(forKey: "bookmarks") as? [[String: Any]] ?? []
    }

    private func shortTitle(_ title: String, fallback: String) -> String {
        let value = title.isEmpty ? fallback : title
        return value.count > 42 ? String(value.prefix(42)) + "…" : value
    }

    private func presentSheet(title: String, actions: [UIAlertAction]) {
        let sheet = UIAlertController(title: title, message: nil, preferredStyle: .actionSheet)
        actions.forEach { sheet.addAction($0) }
        sheet.addAction(UIAlertAction(title: "Закрыть", style: .cancel, handler: nil))
        if let pop = sheet.popoverPresentationController {
            pop.sourceView = view
            pop.sourceRect = CGRect(x: view.bounds.midX, y: view.bounds.maxY - 80, width: 1, height: 1)
            pop.permittedArrowDirections = []
        }
        present(sheet, animated: true, completion: nil)
    }

    private func openHistory() {
        let items = loadHistory()
        if items.isEmpty {
            toast("История пока пуста")
            return
        }
        var actions: [UIAlertAction] = []
        for item in items.prefix(15) {
            let url = item["u"] as? String ?? ""
            let title = item["t"] as? String ?? ""
            let label = shortTitle(title, fallback: prettyUrl(url))
            actions.append(UIAlertAction(title: label, style: .default, handler: { [weak self] _ in
                self?.navigate(to: url)
            }))
        }
        actions.append(UIAlertAction(title: "Очистить историю", style: .destructive, handler: { [weak self] _ in
            UserDefaults.standard.removeObject(forKey: "history")
            self?.toast("История очищена")
        }))
        presentSheet(title: "История", actions: actions)
    }

    private func openBookmarks() {
        let items = loadBookmarks()
        if items.isEmpty {
            toast("Закладок пока нет")
            return
        }
        var actions: [UIAlertAction] = []
        for item in items.prefix(15) {
            let url = item["u"] as? String ?? ""
            let title = item["t"] as? String ?? ""
            let label = shortTitle(title, fallback: prettyUrl(url))
            actions.append(UIAlertAction(title: label, style: .default, handler: { [weak self] _ in
                self?.navigate(to: url)
            }))
        }
        actions.append(UIAlertAction(title: "Очистить закладки", style: .destructive, handler: { [weak self] _ in
            UserDefaults.standard.removeObject(forKey: "bookmarks")
            self?.toast("Закладки очищены")
        }))
        presentSheet(title: "Закладки", actions: actions)
    }

    private func toggleBookmark() {
        guard let url = currentURL(), !newTabVisible else {
            toast("Сначала откройте сайт")
            return
        }
        let s = url.absoluteString
        var items = loadBookmarks()
        if let index = items.firstIndex(where: { ($0["u"] as? String) == s }) {
            items.remove(at: index)
            UserDefaults.standard.set(items, forKey: "bookmarks")
            toast("Удалено из закладок")
        } else {
            let title = (webView.title?.isEmpty == false ? webView.title : nil) ?? prettyUrl(s)
            items.insert(["u": s, "t": title], at: 0)
            UserDefaults.standard.set(items, forKey: "bookmarks")
            toast("Добавлено в закладки")
        }
    }

    /* MARK: - Settings and about */

    private func openSettings() {
        let current = engineKey()
        var actions: [UIAlertAction] = []
        for engine in engines {
            let mark = engine.key == current ? "✓ " : ""
            actions.append(UIAlertAction(title: mark + engine.label, style: .default, handler: { [weak self] _ in
                UserDefaults.standard.set(engine.key, forKey: "engine")
                self?.toast("Поиск: \(engine.label)")
            }))
        }
        actions.append(UIAlertAction(title: "Очистить историю и данные", style: .destructive, handler: { [weak self] _ in
            self?.clearBrowsingData()
        }))
        presentSheet(title: "Поисковая система", actions: actions)
    }

    private func clearBrowsingData() {
        let store = WKWebsiteDataStore.default()
        store.removeData(ofTypes: WKWebsiteDataStore.allWebsiteDataTypes(), modifiedSince: .distantPast, completionHandler: {})
        UserDefaults.standard.removeObject(forKey: "history")
        toast("История и данные сайтов очищены")
    }

    private func openAbout() {
        let alert = UIAlertController(
            title: "Open Browser Mobile",
            message: "Версия 1.0.0\n\nЛёгкий браузер для телефона: поиск, вкладки, история и закладки.\n\ngithub.com/viptopchick123-cmd/OpenBrowser",
            preferredStyle: .alert
        )
        alert.addAction(UIAlertAction(title: "ОК", style: .default, handler: nil))
        present(alert, animated: true, completion: nil)
    }

    private func toast(_ text: String) {
        let label = UILabel()
        label.translatesAutoresizingMaskIntoConstraints = false
        label.text = "  \(text)  "
        label.textColor = Palette.text
        label.backgroundColor = UIColor(hex: 0x2A3045)
        label.font = .systemFont(ofSize: 13, weight: .medium)
        label.textAlignment = .center
        label.numberOfLines = 0
        label.layer.cornerRadius = 16
        label.layer.masksToBounds = true
        view.addSubview(label)
        NSLayoutConstraint.activate([
            label.centerXAnchor.constraint(equalTo: view.centerXAnchor),
            label.bottomAnchor.constraint(equalTo: bottomBar.topAnchor, constant: -16),
            label.leadingAnchor.constraint(greaterThanOrEqualTo: view.leadingAnchor, constant: 24),
            label.trailingAnchor.constraint(lessThanOrEqualTo: view.trailingAnchor, constant: -24),
            label.heightAnchor.constraint(greaterThanOrEqualToConstant: 36)
        ])
        label.alpha = 0
        UIView.animate(withDuration: 0.2, animations: {
            label.alpha = 1
        }, completion: { _ in
            UIView.animate(withDuration: 0.3, delay: 1.6, options: [], animations: {
                label.alpha = 0
            }, completion: { _ in
                label.removeFromSuperview()
            })
        })
    }

    /* MARK: - Actions */

    @objc private func menuTapped() {
        view.endEditing(true)
        if leftOpen { closeDrawers() } else { openLeftDrawer() }
    }

    @objc private func tabsTapped() {
        view.endEditing(true)
        if rightOpen { closeDrawers() } else { openRightDrawer() }
    }

    @objc private func scrimTapped() {
        closeDrawers()
    }

    @objc private func newTabTapped() {
        closeDrawers()
        newTab()
    }

    @objc private func historyTapped() {
        closeDrawers()
        openHistory()
    }

    @objc private func bookmarksTapped() {
        closeDrawers()
        openBookmarks()
    }

    @objc private func toggleBookmarkTapped() {
        closeDrawers()
        toggleBookmark()
    }

    @objc private func settingsTapped() {
        closeDrawers()
        openSettings()
    }

    @objc private func aboutTapped() {
        closeDrawers()
        openAbout()
    }

    @objc private func backTapped() {
        if !newTabVisible && webView.canGoBack { webView.goBack() }
    }

    @objc private func forwardTapped() {
        if !newTabVisible && webView.canGoForward { webView.goForward() }
    }

    @objc private func reloadTapped() {
        if !newTabVisible { webView.reload() }
    }

    @objc private func homeTapped() {
        closeDrawers()
        goHome()
    }

    @objc private func quickLinkTapped(_ sender: QuickLinkButton) {
        navigate(to: sender.linkURL)
    }

    @objc private func tabRowTapped(_ sender: UIButton) {
        closeDrawers()
        switchTab(sender.tag)
    }

    @objc private func tabCloseTapped(_ sender: UIButton) {
        closeTab(sender.tag)
    }

    /* MARK: - UITextFieldDelegate */

    func textFieldShouldReturn(_ textField: UITextField) -> Bool {
        if textField === omnibox {
            let text = textField.text ?? ""
            textField.resignFirstResponder()
            navigate(to: text)
            return true
        }
        if textField === ntSearch {
            let text = textField.text ?? ""
            textField.text = ""
            textField.resignFirstResponder()
            navigate(to: text)
            return true
        }
        return true
    }

    func textFieldDidBeginEditing(_ textField: UITextField) {
        if textField === omnibox {
            DispatchQueue.main.async {
                textField.selectAll(nil)
            }
        }
    }

    /* MARK: - WKNavigationDelegate */

    func webView(_ webView: WKWebView, didStartProvisionalNavigation navigation: WKNavigation!) {
        guard let url = webView.url, url.scheme != "about" else { return }
        let s = url.absoluteString
        tabs[activeTab].url = s
        if !omnibox.isFirstResponder {
            omnibox.text = prettyUrl(s)
        }
        progressView.isHidden = newTabVisible
        updateNavButtons()
    }

    func webView(_ webView: WKWebView, didCommit navigation: WKNavigation!) {
        updateNavButtons()
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        progressView.isHidden = true
        guard let url = webView.url, url.scheme == "http" || url.scheme == "https" else {
            updateNavButtons()
            return
        }
        let s = url.absoluteString
        tabs[activeTab].url = s
        if let title = webView.title, !title.isEmpty {
            tabs[activeTab].title = title
        }
        if !omnibox.isFirstResponder {
            omnibox.text = prettyUrl(s)
        }
        recordHistory(url: s, title: tabs[activeTab].title)
        updateTabsList()
        updateNavButtons()
    }

    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        progressView.isHidden = true
        updateNavButtons()
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        progressView.isHidden = true
        updateNavButtons()
    }

    func webView(
        _ webView: WKWebView,
        decidePolicyFor navigationAction: WKNavigationAction,
        decisionHandler: @escaping (WKNavigationActionPolicy) -> Void
    ) {
        guard let url = navigationAction.request.url else {
            decisionHandler(.allow)
            return
        }
        let scheme = url.scheme?.lowercased() ?? ""
        if ["http", "https", "about", "data", "blob"].contains(scheme) {
            decisionHandler(.allow)
            return
        }
        if scheme == "javascript" {
            decisionHandler(.cancel)
            return
        }
        UIApplication.shared.open(url, options: [:], completionHandler: nil)
        decisionHandler(.cancel)
    }

    func webView(
        _ webView: WKWebView,
        createWebViewWith configuration: WKWebViewConfiguration,
        for navigationAction: WKNavigationAction,
        windowFeatures: WKWindowFeatures
    ) -> WKWebView? {
        if navigationAction.targetFrame == nil, let url = navigationAction.request.url {
            let scheme = url.scheme?.lowercased() ?? ""
            if scheme == "http" || scheme == "https" {
                webView.load(URLRequest(url: url))
            }
        }
        return nil
    }
}
