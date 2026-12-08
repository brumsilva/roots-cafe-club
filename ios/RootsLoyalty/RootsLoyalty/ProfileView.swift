import SwiftUI

struct ProfileView: View {
    @Environment(AppModel.self) private var appModel

    var body: some View {
        List {
            Section {
                HStack(spacing: 13) {
                    RootsMark(size: 48)
                    VStack(alignment: .leading, spacing: 4) {
                        Text("ROOTS · CLUBE DO CAFÉ")
                            .font(.system(size: 10, weight: .heavy, design: .rounded))
                            .tracking(1)
                            .foregroundStyle(RootsTheme.plum)
                        Text("O seu café de sempre, mais perto.")
                            .font(.system(size: 13, weight: .medium))
                            .foregroundStyle(RootsTheme.muted)
                    }
                }
                .padding(.vertical, 8)
            }

            Section("O seu cartão") {
                LabeledContent("Selos", value: "\(appModel.member?.balance ?? 0) / \(appModel.member?.rewardStamps ?? 10)")
                LabeledContent("Nome", value: [appModel.customer?.firstName, appModel.customer?.lastName].compactMap { $0 }.joined(separator: " "))
                LabeledContent("E-mail", value: appModel.customer?.email ?? "—")
                LabeledContent("Telefone", value: appModel.customer?.phone ?? "—")
                if let gender = appModel.customer?.gender {
                    LabeledContent("Gênero", value: genderLabel(gender))
                }
            }

            Section("Privacidade") {
                Label {
                    Text("Seus dados identificam sua conta e vinculam a ela um cartão. O QR identifica o cartão; só a equipe pode validar compras.")
                        .font(.system(size: 12))
                        .foregroundStyle(RootsTheme.muted)
                } icon: {
                    Image(systemName: "lock.shield.fill").foregroundStyle(RootsTheme.plum)
                }
                .padding(.vertical, 4)

                if appModel.member?.locationOptIn == true {
                    Label {
                        Text("Ativou lembretes de proximidade no cadastro. A localização fica no dispositivo e não é enviada à Roots.")
                            .font(.system(size: 12))
                            .foregroundStyle(RootsTheme.muted)
                    } icon: {
                        Image(systemName: "location.circle.fill").foregroundStyle(RootsTheme.plum)
                    }
                    .padding(.vertical, 4)
                } else {
                    Label {
                        Text("Lembretes de proximidade não estão ativados.")
                            .font(.system(size: 12))
                            .foregroundStyle(RootsTheme.muted)
                    } icon: {
                        Image(systemName: "location.slash.circle.fill").foregroundStyle(RootsTheme.muted)
                    }
                    .padding(.vertical, 4)
                }
            }

            Section {
                Button(role: .destructive) {
                    Task { await appModel.signOutCustomer() }
                } label: {
                    Label("Sair da conta", systemImage: "rectangle.portrait.and.arrow.right")
                }
            }
        }
        .scrollContentBackground(.hidden)
        .background(RootsTheme.cream)
        .navigationTitle("Perfil")
        .navigationBarTitleDisplayMode(.inline)
    }

    private func genderLabel(_ value: String) -> String {
        switch value {
        case "female": "Feminino"
        case "male": "Masculino"
        case "non_binary": "Não binário"
        case "prefer_not_to_say": "Prefiro não responder"
        default: "Outro"
        }
    }
}
