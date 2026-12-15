import SwiftUI

/// Bramble palette (see docs/design-system.md). The old names stay so existing views compile;
/// each now points at its Bramble equivalent.
enum RootsTheme {
    static let berry = Color(red: 0.396, green: 0.220, blue: 0.439)        // #653870
    static let surface = Color(red: 0.988, green: 0.957, blue: 0.886)      // #fcf4e2
    static let surfaceRaised = Color(red: 1.000, green: 0.980, blue: 0.941) // #fffaf0
    static let line = Color(red: 0.902, green: 0.851, blue: 0.765)         // #e6d9c3
    static let berrySoft = Color(red: 0.898, green: 0.776, blue: 0.804)    // #e5c6cd
    static let blush = Color(red: 0.957, green: 0.776, blue: 0.808)        // #f4c6ce
    static let terracotta = Color(red: 0.906, green: 0.580, blue: 0.451)   // #e79473
    static let mauve = Color(red: 0.706, green: 0.486, blue: 0.596)        // #b47c98

    static let plum = berry
    static let plumLight = berry
    static let cream = surface
    static let paper = surfaceRaised
    static let peach = Color(red: 0.957, green: 0.757, blue: 0.616)        // #f4c19d
    static let coral = terracotta
    static let lilac = berrySoft
    static let ink = Color(red: 0.157, green: 0.149, blue: 0.153)          // #282627
    static let muted = Color(red: 0.369, green: 0.329, blue: 0.349)        // #5e5459

    /// Bramble cards are flat berry; kept as a gradient type so callers need no change.
    static let cardGradient = LinearGradient(colors: [berry, berry], startPoint: .top, endPoint: .bottom)
}

struct RootsMark: View {
    var size: CGFloat = 40

    var body: some View {
        Text("R")
            .font(.system(size: size * 0.48, weight: .heavy, design: .rounded))
            .foregroundStyle(.white)
            .frame(width: size, height: size)
            .background(RootsTheme.plum, in: Circle())
            .overlay(Circle().stroke(RootsTheme.cream, lineWidth: 3).padding(2))
            .accessibilityLabel("Roots Café")
    }
}

struct StampProgress: View {
    let balance: Int
    let goal: Int
    var compact = false

    private var columns: [GridItem] {
        Array(repeating: GridItem(.flexible(), spacing: compact ? 6 : 10), count: 5)
    }

    var body: some View {
        LazyVGrid(columns: columns, spacing: compact ? 6 : 10) {
            ForEach(0..<goal, id: \.self) { index in
                let isEarned = index < balance
                ZStack {
                    Circle()
                        .fill(isEarned ? RootsTheme.peach : .white.opacity(0.10))
                    Circle()
                        .strokeBorder(isEarned ? RootsTheme.peach : .white.opacity(0.55), lineWidth: 1)
                    Image(systemName: isEarned ? "cup.and.saucer.fill" : "cup.and.saucer")
                        .font(.system(size: compact ? 14 : 18, weight: .semibold))
                        .foregroundStyle(isEarned ? RootsTheme.plum : .white.opacity(0.82))
                    if index == goal - 1 {
                        Image(systemName: "sparkle")
                            .font(.system(size: compact ? 8 : 10, weight: .black))
                            .foregroundStyle(isEarned ? RootsTheme.plum : RootsTheme.peach)
                            .offset(x: compact ? 11 : 14, y: compact ? -11 : -14)
                    }
                }
                .frame(width: compact ? 34 : 42, height: compact ? 34 : 42)
                .frame(maxWidth: .infinity)
                .accessibilityLabel(isEarned ? "Stamp \(index + 1), collected" : "Stamp \(index + 1), to go")
            }
        }
        .accessibilityElement(children: .contain)
    }
}

struct BrandEyebrow: View {
    let text: String

    var body: some View {
        HStack(spacing: 8) {
            Capsule().fill(RootsTheme.peach).frame(width: 22, height: 2)
            Text(text.uppercased())
                .font(.system(size: 10, weight: .bold, design: .rounded))
                .tracking(1.5)
                .foregroundStyle(RootsTheme.muted)
        }
    }
}

struct RootsAuthHero: View {
    let title: String
    let subtitle: String
    var actionTitle: String? = nil
    var action: (() -> Void)? = nil

    var body: some View {
        ZStack(alignment: .bottomLeading) {
            RootsTheme.cardGradient
            Circle().stroke(.white.opacity(0.12), lineWidth: 1).frame(width: 245).offset(x: 208, y: -54)
            Circle().fill(.white.opacity(0.07)).frame(width: 172).offset(x: 232, y: 72)
            Image(systemName: "cup.and.saucer.fill")
                .font(.system(size: 82, weight: .light))
                .foregroundStyle(.white.opacity(0.20))
                .rotationEffect(.degrees(-12))
                .offset(x: 244, y: -92)

            VStack(alignment: .leading, spacing: 0) {
                HStack {
                    HStack(spacing: 10) {
                        Text("R")
                            .font(.system(size: 23, weight: .heavy, design: .rounded))
                            .foregroundStyle(RootsTheme.plum)
                            .frame(width: 42, height: 42)
                            .background(RootsTheme.cream, in: Circle())
                        Text("ROOTS")
                            .font(.system(size: 14, weight: .black, design: .rounded))
                            .tracking(1.6)
                            .foregroundStyle(.white)
                    }
                    Spacer()
                    if let actionTitle, let action {
                        Button(actionTitle, action: action)
                            .font(.system(size: 12, weight: .bold, design: .rounded))
                            .foregroundStyle(.white)
                            .padding(.horizontal, 14)
                            .frame(height: 38)
                            .overlay(Capsule().stroke(.white.opacity(0.45), lineWidth: 1))
                    }
                }
                Spacer(minLength: 30)
                Text("ROOTS · DUBLIN")
                    .font(.system(size: 10, weight: .heavy, design: .rounded))
                    .tracking(1.8)
                    .foregroundStyle(RootsTheme.peach)
                    .padding(.bottom, 8)
                Text(title)
                    .font(.system(size: 33, weight: .heavy, design: .rounded))
                    .tracking(-1)
                    .foregroundStyle(.white)
                    .fixedSize(horizontal: false, vertical: true)
                Text(subtitle)
                    .font(.system(size: 13, weight: .medium))
                    .foregroundStyle(.white.opacity(0.82))
                    .lineSpacing(3)
                    .padding(.top, 7)
            }
            .padding(.horizontal, 24)
            .padding(.top, 16)
            .padding(.bottom, 44)
        }
        .frame(height: 270)
        .clipShape(RoundedRectangle(cornerRadius: 30, style: .continuous))
        .padding(.horizontal, 12)
        .accessibilityElement(children: .contain)
    }
}

struct BrandButtonStyle: ButtonStyle {
    var prominent = true

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.system(size: 15, weight: .bold, design: .rounded))
            .foregroundStyle(prominent ? RootsTheme.surface : RootsTheme.plum)
            .frame(maxWidth: .infinity, minHeight: 52)
            .background(prominent ? RootsTheme.plum : RootsTheme.lilac, in: Capsule())
            .background(Capsule().fill(RootsTheme.ink).offset(y: prominent && !configuration.isPressed ? 4 : 0))
            .offset(y: configuration.isPressed ? 2 : 0)
            .opacity(configuration.isPressed ? 0.82 : 1)
            .scaleEffect(configuration.isPressed ? 0.99 : 1)
    }
}

struct RootsCardSurface<Content: View>: View {
    @ViewBuilder var content: Content

    var body: some View {
        content
            .padding(18)
            .background(RootsTheme.paper, in: RoundedRectangle(cornerRadius: 22, style: .continuous))
            .overlay(RoundedRectangle(cornerRadius: 22, style: .continuous).stroke(RootsTheme.line, lineWidth: 2))
    }
}
