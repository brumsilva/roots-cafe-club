import SwiftUI

struct HomeView: View {
    @Environment(AppModel.self) private var appModel
    @Binding var selection: CustomerTab
    @State private var promotions: [Promotion] = []

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 24) {
                HStack {
                    VStack(alignment: .leading, spacing: 4) {
                        Text("Olá, fã de café")
                            .font(.system(size: 29, weight: .heavy, design: .rounded))
                            .tracking(-0.8)
                            .foregroundStyle(RootsTheme.plum)
                    }
                    Spacer()
                    RootsMark(size: 44)
                }
                .padding(.top, 12)

                if let member = appModel.member {
                    HomeLoyaltyCard(member: member) {
                        selection = .card
                    }
                }

                HStack {
                    Text("Destaques da Roots")
                        .font(.system(size: 19, weight: .heavy, design: .rounded))
                        .foregroundStyle(RootsTheme.ink)
                    Spacer()
                    Button("Ver regras") { selection = .rewards }
                        .font(.system(size: 12, weight: .bold))
                        .foregroundStyle(RootsTheme.plum)
                }

                ScrollView(.horizontal, showsIndicators: false) {
                    HStack(spacing: 12) {
                        HighlightCard(
                            kicker: "O CLUBE ROOTS",
                            title: "10 cafés,\n1 por nossa conta",
                            symbol: "cup.and.saucer.fill",
                            color: RootsTheme.lilac
                        ) { selection = .rewards }
                        HighlightCard(
                            kicker: "NO BALCÃO",
                            title: "Mostre o seu\nQR depois da compra",
                            symbol: "qrcode",
                            color: Color(red: 1.0, green: 0.91, blue: 0.83)
                        ) { selection = .card }
                    }
                }

                if !promotions.isEmpty {
                    Text("Promoções")
                        .font(.system(size: 19, weight: .heavy, design: .rounded))
                        .foregroundStyle(RootsTheme.ink)
                    ForEach(promotions) { promotion in
                        VStack(alignment: .leading, spacing: 5) {
                            Text(promotion.title)
                                .font(.system(size: 14, weight: .heavy, design: .rounded))
                                .foregroundStyle(RootsTheme.plum)
                            Text(promotion.message)
                                .font(.system(size: 12))
                                .foregroundStyle(RootsTheme.ink)
                        }
                        .padding(14)
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .background(RootsTheme.lilac, in: RoundedRectangle(cornerRadius: 19, style: .continuous))
                        .accessibilityElement(children: .combine)
                    }
                }

                HStack {
                    Text("A sua próxima recompensa")
                        .font(.system(size: 19, weight: .heavy, design: .rounded))
                        .foregroundStyle(RootsTheme.ink)
                    Spacer()
                    Button("Ver tudo") { selection = .rewards }
                        .font(.system(size: 12, weight: .bold))
                        .foregroundStyle(RootsTheme.plum)
                }

                if let member = appModel.member {
                    RewardTeaser(member: member) { selection = .rewards }
                }

                Text("Cafés premium e extras são cobrados à parte. Consulte a equipe sobre as bebidas elegíveis.")
                    .font(.system(size: 11))
                    .foregroundStyle(RootsTheme.muted)
                    .lineSpacing(3)
                    .padding(.bottom, 18)
            }
            .padding(.horizontal, 18)
            .frame(maxWidth: 600)
            .frame(maxWidth: .infinity)
        }
        .background(RootsTheme.cream.ignoresSafeArea())
        .navigationBarHidden(true)
        .task { await loadPromotions() }
        .refreshable {
            await appModel.refreshMember()
            await loadPromotions()
        }
    }

    private func loadPromotions() async {
        if let latest = try? await appModel.api.customerPromotions() { promotions = latest.promotions }
    }
}

private struct HomeLoyaltyCard: View {
    let member: Member
    let showCard: () -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: 15) {
            HStack {
                HStack(spacing: 7) {
                    Image(systemName: "sparkle").foregroundStyle(RootsTheme.peach)
                    Text("SALDO ROOTS")
                        .font(.system(size: 10, weight: .heavy, design: .rounded))
                        .tracking(1.3)
                }
                Spacer()
                Text("ROOTS CLUB")
                    .font(.system(size: 9, weight: .heavy, design: .rounded))
                    .tracking(1)
                    .padding(.horizontal, 10)
                    .padding(.vertical, 6)
                    .background(.white.opacity(0.16), in: Capsule())
            }

            HStack(alignment: .firstTextBaseline, spacing: 8) {
                Text("\(member.progressBalance)")
                    .font(.system(size: 34, weight: .heavy, design: .rounded))
                    .contentTransition(.numericText())
                Text("/ \(member.rewardStamps) cafés")
                    .font(.system(size: 13, weight: .medium))
                    .foregroundStyle(.white.opacity(0.78))
                Spacer()
                if member.rewardIsReady {
                    Text("RECOMPENSA")
                        .font(.system(size: 9, weight: .heavy, design: .rounded))
                        .foregroundStyle(RootsTheme.plum)
                        .padding(.horizontal, 9)
                        .padding(.vertical, 6)
                        .background(RootsTheme.peach, in: Capsule())
                }
            }

            StampProgress(balance: member.progressBalance, goal: member.rewardStamps, compact: true)

            Button(action: showCard) {
                HStack {
                    Image(systemName: "qrcode")
                    Text("Mostrar o meu QR")
                    Spacer()
                    Image(systemName: "chevron.right")
                }
                .font(.system(size: 13, weight: .bold, design: .rounded))
                .foregroundStyle(RootsTheme.plum)
                .padding(.horizontal, 16)
                .frame(height: 46)
                .background(.white, in: Capsule())
            }
            .buttonStyle(.plain)
        }
        .padding(18)
        .foregroundStyle(.white)
        .background(RootsTheme.cardGradient, in: RoundedRectangle(cornerRadius: 24, style: .continuous))
        .shadow(color: RootsTheme.plum.opacity(0.18), radius: 18, x: 0, y: 10)
    }
}

private struct HighlightCard: View {
    let kicker: String
    let title: String
    let symbol: String
    let color: Color
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            VStack(alignment: .leading, spacing: 12) {
                HStack {
                    Text(kicker)
                        .font(.system(size: 9, weight: .heavy, design: .rounded))
                        .tracking(1)
                    Spacer()
                    Image(systemName: symbol)
                        .font(.system(size: 22, weight: .semibold))
                }
                Text(title)
                    .font(.system(size: 20, weight: .heavy, design: .rounded))
                    .tracking(-0.4)
                    .multilineTextAlignment(.leading)
                Spacer(minLength: 0)
                Text("Ver como funciona  ›")
                    .font(.system(size: 11, weight: .bold))
            }
            .foregroundStyle(RootsTheme.plum)
            .padding(15)
            .frame(width: 218, height: 144, alignment: .leading)
            .background(color, in: RoundedRectangle(cornerRadius: 19, style: .continuous))
        }
        .buttonStyle(.plain)
    }
}

private struct RewardTeaser: View {
    let member: Member
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            HStack(spacing: 0) {
                VStack(spacing: 4) {
                    Image(systemName: "cup.and.saucer.fill")
                        .font(.system(size: 19))
                    Text("CAFÉ")
                        .font(.system(size: 8, weight: .heavy, design: .rounded))
                        .tracking(1)
                }
                .foregroundStyle(.white)
                .frame(width: 56)
                .frame(maxHeight: .infinity)
                .background(RootsTheme.plumLight)

                VStack(alignment: .leading, spacing: 5) {
                    Text("RECOMPENSA ROOTS")
                        .font(.system(size: 9, weight: .heavy, design: .rounded))
                        .tracking(1)
                        .foregroundStyle(RootsTheme.plum)
                    Text("Um café padrão grátis")
                        .font(.system(size: 14, weight: .heavy, design: .rounded))
                        .foregroundStyle(RootsTheme.ink)
                    Text(member.rewardIsReady ? "Pronto para resgatar no balcão" : "Faltam \(max(member.rewardStamps - member.balance, 0)) cafés elegíveis")
                        .font(.system(size: 11))
                        .foregroundStyle(RootsTheme.muted)
                    ProgressView(value: Double(member.progressBalance), total: Double(max(member.rewardStamps, 1)))
                        .tint(RootsTheme.plum)
                        .padding(.top, 3)
                }
                .padding(13)
                Spacer(minLength: 3)
                Image(systemName: "chevron.right")
                    .font(.system(size: 12, weight: .bold))
                    .foregroundStyle(RootsTheme.plum)
                    .padding(.trailing, 13)
            }
            .frame(height: 104)
            .background(RootsTheme.paper, in: RoundedRectangle(cornerRadius: 19, style: .continuous))
            .clipShape(RoundedRectangle(cornerRadius: 19, style: .continuous))
        }
        .buttonStyle(.plain)
    }
}
