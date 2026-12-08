import SwiftUI

struct OnboardingView: View {
    @Environment(AppModel.self) private var appModel
    @State private var isCreatingAccount = false
    @State private var firstName = ""
    @State private var lastName = ""
    @State private var email = ""
    @State private var phone = ""
    @State private var password = ""
    @State private var gender = ""
    @State private var locationOptIn = false
    @State private var choosingGender = false

    private var genderTitle: String {
        switch gender {
        case "female": "Feminino"
        case "male": "Masculino"
        case "non_binary": "Não binário"
        case "prefer_not_to_say": "Prefiro não responder"
        case "self_described": "Outro"
        default: "Não informar"
        }
    }

    var body: some View {
        ScrollView {
            VStack(spacing: 0) {
                RootsAuthHero(
                    title: isCreatingAccount ? "O seu ritual começa aqui." : "Que bom ter você de volta.",
                    subtitle: "A cada dez cafés elegíveis, um café padrão fica por nossa conta.",
                    actionTitle: "Equipe",
                    action: { appModel.enterStaffMode() }
                )

                VStack(alignment: .leading, spacing: 18) {
                    HStack(spacing: 4) {
                        authModeButton("Entrar", selected: !isCreatingAccount) { isCreatingAccount = false; appModel.clearError() }
                        authModeButton("Criar conta", selected: isCreatingAccount) { isCreatingAccount = true; appModel.clearError() }
                    }
                    .padding(4)
                    .background(RootsTheme.cream, in: RoundedRectangle(cornerRadius: 14, style: .continuous))

                    if isCreatingAccount {
                        VStack(spacing: 12) {
                            labeledField("NOME", symbol: "person") {
                                TextField("Seu nome", text: $firstName)
                                    .textContentType(.givenName).textInputAutocapitalization(.words)
                            }
                            labeledField("SOBRENOME", symbol: "person") {
                                TextField("Seu sobrenome", text: $lastName)
                                    .textContentType(.familyName).textInputAutocapitalization(.words)
                            }
                            genderField
                        }
                    }

                    VStack(spacing: 12) {
                        labeledField("E-MAIL", symbol: "envelope") {
                            TextField("voce@email.com", text: $email)
                                .textContentType(.emailAddress).keyboardType(.emailAddress)
                                .textInputAutocapitalization(.never).autocorrectionDisabled()
                        }
                        if isCreatingAccount {
                            labeledField("TELEFONE", symbol: "phone") {
                                TextField("08… ou +353…", text: $phone)
                                    .textContentType(.telephoneNumber).keyboardType(.phonePad)
                            }
                        }
                        labeledField(isCreatingAccount ? "CRIE UMA SENHA" : "SENHA", symbol: "lock") {
                            SecureField(isCreatingAccount ? "Mínimo 8 caracteres" : "Sua senha", text: $password)
                                .textContentType(isCreatingAccount ? .newPassword : .password)
                        }
                    }

                    if isCreatingAccount {
                        VStack(alignment: .leading, spacing: 13) {
                            Toggle(isOn: $locationOptIn) {
                                VStack(alignment: .leading, spacing: 3) {
                                    Text("Lembretes perto da Roots")
                                        .font(.system(size: 13, weight: .bold, design: .rounded))
                                        .foregroundStyle(RootsTheme.ink)
                                    Text("Opcional e sujeito às configurações da Wallet.")
                                        .font(.system(size: 11)).foregroundStyle(RootsTheme.muted)
                                }
                            }
                            .tint(RootsTheme.plum)

                            Text("Usamos nome, e-mail e telefone para proteger sua conta e associar seu cartão. Gênero é opcional. Seus dados não serão usados para campanhas sem uma escolha separada.")
                                .font(.system(size: 11)).foregroundStyle(RootsTheme.muted).lineSpacing(3)
                        }
                        .padding(13)
                        .background(RootsTheme.cream.opacity(0.8), in: RoundedRectangle(cornerRadius: 15, style: .continuous))
                    }

                    if let error = appModel.errorMessage {
                        Label(error, systemImage: "exclamationmark.circle.fill")
                            .font(.system(size: 12, weight: .medium))
                            .foregroundStyle(.red)
                            .fixedSize(horizontal: false, vertical: true)
                    }

                    Button {
                        Task {
                            if isCreatingAccount {
                                await appModel.registerCustomer(firstName: firstName, lastName: lastName, gender: gender.isEmpty ? nil : gender, email: email, phone: phone, password: password, locationOptIn: locationOptIn)
                            } else {
                                await appModel.signInCustomer(email: email, password: password)
                            }
                        }
                    } label: {
                        HStack(spacing: 10) {
                            if appModel.isCreatingCard { ProgressView().tint(.white) }
                            Text(appModel.isCreatingCard ? "A validar…" : (isCreatingAccount ? "Criar conta e cartão" : "Entrar no clube"))
                            if !appModel.isCreatingCard { Image(systemName: "arrow.right") }
                        }
                        .font(.system(size: 15, weight: .heavy, design: .rounded))
                        .foregroundStyle(.white)
                        .frame(maxWidth: .infinity, minHeight: 54)
                        .background(RootsTheme.plum, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
                    }
                    .disabled(!canSubmit || appModel.isCreatingCard)
                    .opacity((!canSubmit || appModel.isCreatingCard) ? 0.62 : 1)
                    .padding(.top, 2)
                }
                .padding(20)
                .background(RootsTheme.paper, in: RoundedRectangle(cornerRadius: 24, style: .continuous))
                .overlay(RoundedRectangle(cornerRadius: 24, style: .continuous).stroke(RootsTheme.plum.opacity(0.12), lineWidth: 1))
                .shadow(color: RootsTheme.plum.opacity(0.10), radius: 22, x: 0, y: 10)
                .padding(.horizontal, 20)
                .padding(.top, -28)
                .padding(.bottom, 30)
                .frame(maxWidth: 520)
            }
            .frame(maxWidth: .infinity)
        }
        .scrollDismissesKeyboard(.interactively)
        .background(RootsTheme.cream.ignoresSafeArea())
        .confirmationDialog("Gênero (opcional)", isPresented: $choosingGender, titleVisibility: .visible) {
            Button("Não informar") { gender = "" }
            Button("Feminino") { gender = "female" }
            Button("Masculino") { gender = "male" }
            Button("Não binário") { gender = "non_binary" }
            Button("Prefiro não responder") { gender = "prefer_not_to_say" }
            Button("Outro") { gender = "self_described" }
            Button("Cancelar", role: .cancel) { }
        }
    }

    private var canSubmit: Bool {
        guard !email.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty, !password.isEmpty else { return false }
        return !isCreatingAccount || (!firstName.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty && !lastName.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty && !phone.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty && password.count >= 8)
    }

    private var genderField: some View {
        VStack(alignment: .leading, spacing: 7) {
            Text("GÊNERO · OPCIONAL")
                .font(.system(size: 9, weight: .heavy, design: .rounded)).tracking(1.1)
                .foregroundStyle(RootsTheme.muted)
            Button { choosingGender = true } label: {
                HStack(spacing: 11) {
                    Image(systemName: "person.crop.circle")
                        .font(.system(size: 16, weight: .medium)).foregroundStyle(RootsTheme.plum)
                        .frame(width: 20)
                    Text(genderTitle).font(.system(size: 14, weight: .semibold, design: .rounded)).foregroundStyle(RootsTheme.ink)
                    Spacer()
                    Image(systemName: "chevron.down").font(.system(size: 11, weight: .bold)).foregroundStyle(RootsTheme.muted)
                }
                .padding(.horizontal, 13).frame(minHeight: 48)
                .background(RootsTheme.cream, in: RoundedRectangle(cornerRadius: 13, style: .continuous))
                .overlay(RoundedRectangle(cornerRadius: 13, style: .continuous).stroke(RootsTheme.plum.opacity(0.10), lineWidth: 1))
                .contentShape(RoundedRectangle(cornerRadius: 13, style: .continuous))
            }
            .buttonStyle(.plain)
            .accessibilityHint("Opcional. Toque para escolher ou deixar sem resposta.")
        }
    }

    private func authModeButton(_ title: String, selected: Bool, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Text(title)
                .font(.system(size: 13, weight: .heavy, design: .rounded))
                .foregroundStyle(selected ? .white : RootsTheme.muted)
                .frame(maxWidth: .infinity, minHeight: 43)
                .background(selected ? RootsTheme.plum : .clear, in: RoundedRectangle(cornerRadius: 11, style: .continuous))
        }
        .buttonStyle(.plain)
    }

    private func labeledField<Input: View>(_ title: String, symbol: String, @ViewBuilder input: () -> Input) -> some View {
        VStack(alignment: .leading, spacing: 7) {
            Text(title).font(.system(size: 9, weight: .heavy, design: .rounded)).tracking(1.1).foregroundStyle(RootsTheme.muted)
            HStack(spacing: 11) {
                Image(systemName: symbol).font(.system(size: 15, weight: .medium)).foregroundStyle(RootsTheme.plum).frame(width: 20)
                input().font(.system(size: 14, weight: .medium, design: .rounded)).foregroundStyle(RootsTheme.ink)
            }
            .padding(.horizontal, 13).frame(minHeight: 48)
            .background(RootsTheme.cream, in: RoundedRectangle(cornerRadius: 13, style: .continuous))
            .overlay(RoundedRectangle(cornerRadius: 13, style: .continuous).stroke(RootsTheme.plum.opacity(0.10), lineWidth: 1))
        }
    }
}
