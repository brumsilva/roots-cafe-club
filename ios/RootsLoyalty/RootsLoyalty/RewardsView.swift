import SwiftUI

struct RewardsView: View {
    @Environment(AppModel.self) private var appModel

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 18) {
                BrandEyebrow(text: "Roots · benefícios")
                    .padding(.top, 8)
                Text("Cafés que\nviram recompensa.")
                    .font(.system(size: 31, weight: .heavy, design: .rounded))
                    .tracking(-0.9)
                    .foregroundStyle(RootsTheme.plum)

                if let member = appModel.member {
                    RewardProgressCard(member: member)
                    RootsCardSurface {
                        VStack(alignment: .leading, spacing: 12) {
                            Label("Como funciona", systemImage: "sparkles")
                                .font(.system(size: 16, weight: .heavy, design: .rounded))
                                .foregroundStyle(RootsTheme.plum)
                            RuleRow(number: "01", text: "Peça uma bebida elegível e mostre o cartão à equipe.")
                            RuleRow(number: "02", text: "A equipe confirma a compra e adiciona um selo por café elegível.")
                            RuleRow(number: "03", text: "Com dez selos, resgate um café padrão no balcão.")
                        }
                    }
                    RootsCardSurface {
                        Label {
                            Text("Bebidas premium e extras são cobrados à parte. A equipe confirma quais cafés são elegíveis.")
                                .font(.system(size: 12))
                                .foregroundStyle(RootsTheme.muted)
                        } icon: {
                            Image(systemName: "info.circle.fill").foregroundStyle(RootsTheme.plum)
                        }
                    }
                }
            }
            .padding(18)
            .frame(maxWidth: 560)
            .frame(maxWidth: .infinity)
        }
        .background(RootsTheme.cream.ignoresSafeArea())
        .navigationTitle("Recompensas")
        .navigationBarTitleDisplayMode(.inline)
        .refreshable { await appModel.refreshMember() }
    }
}

private struct RewardProgressCard: View {
    let member: Member

    var body: some View {
        VStack(alignment: .leading, spacing: 14) {
            HStack {
                Image(systemName: "cup.and.saucer.fill")
                    .font(.system(size: 20))
                    .foregroundStyle(RootsTheme.peach)
                Spacer()
                Text(member.rewardIsReady ? "PRONTO" : "A CAMINHO")
                    .font(.system(size: 9, weight: .heavy, design: .rounded))
                    .tracking(1)
                    .padding(.horizontal, 9)
                    .padding(.vertical, 6)
                    .background(.white.opacity(0.15), in: Capsule())
            }
            Text("Um café padrão grátis")
                .font(.system(size: 22, weight: .heavy, design: .rounded))
            Text(member.rewardIsReady ? "Mostre o cartão à equipe para resgatar." : "Mais \(max(member.rewardStamps - member.balance, 0)) cafés elegíveis para desbloquear.")
                .font(.system(size: 13))
                .foregroundStyle(.white.opacity(0.78))
            ProgressView(value: Double(member.progressBalance), total: Double(max(member.rewardStamps, 1)))
                .tint(RootsTheme.peach)
            Text("\(member.progressBalance) de \(member.rewardStamps) selos")
                .font(.system(size: 11, weight: .semibold))
                .foregroundStyle(.white.opacity(0.8))
        }
        .foregroundStyle(.white)
        .padding(20)
        .background(RootsTheme.cardGradient, in: RoundedRectangle(cornerRadius: 22, style: .continuous))
    }
}

private struct RuleRow: View {
    let number: String
    let text: String

    var body: some View {
        HStack(alignment: .top, spacing: 11) {
            Text(number)
                .font(.system(size: 10, weight: .heavy, design: .rounded))
                .foregroundStyle(RootsTheme.plum)
                .frame(width: 26, height: 26)
                .background(RootsTheme.lilac, in: Circle())
            Text(text)
                .font(.system(size: 13))
                .foregroundStyle(RootsTheme.ink)
                .fixedSize(horizontal: false, vertical: true)
        }
    }
}
