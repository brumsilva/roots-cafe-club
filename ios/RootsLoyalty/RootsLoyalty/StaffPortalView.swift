import SwiftUI

struct StaffPortalView: View {
    let onExit: () -> Void
    @Environment(AppModel.self) private var appModel
    @State private var dashboard: StaffDashboard?
    @State private var isCheckingSession = true
    @State private var loginNotice: String?

    var body: some View {
        Group {
            if let dashboard {
                StaffDashboardView(dashboard: dashboard, onLogout: onExit)
            } else {
                StaffLoginView(notice: loginNotice, onCancel: onExit) {
                    await loadDashboard()
                }
            }
        }
        .overlay {
            if isCheckingSession {
                ProgressView("A verificar acesso…")
                    .padding(22)
                    .background(.regularMaterial, in: RoundedRectangle(cornerRadius: 18))
            }
        }
        .task { await checkExistingSession() }
    }

    private func checkExistingSession() async {
        defer { isCheckingSession = false }
        do {
            dashboard = try await appModel.api.staffDashboard()
        } catch {
            loginNotice = nil
        }
    }

    private func loadDashboard() async -> Bool {
        do {
            dashboard = try await appModel.api.staffDashboard()
            loginNotice = nil
            return true
        } catch {
            loginNotice = error.localizedDescription
            return false
        }
    }
}

private struct StaffLoginView: View {
    let notice: String?
    let onCancel: () -> Void
    let onLogin: () async -> Bool

    @Environment(AppModel.self) private var appModel
    @State private var email = ""
    @State private var password = ""
    @State private var isSubmitting = false
    @State private var errorMessage: String?

    var body: some View {
        ScrollView {
            VStack(spacing: 0) {
                RootsAuthHero(
                    title: "Olá, equipe.",
                    subtitle: "Entre para validar compras e acompanhar o clube."
                )
                VStack(alignment: .leading, spacing: 17) {
                    Text("ACESSO DA CAFETERIA")
                        .font(.system(size: 10, weight: .heavy, design: .rounded)).tracking(1.4)
                        .foregroundStyle(RootsTheme.muted)
                    VStack(spacing: 13) {
                        labeledField("E-MAIL DE TRABALHO", symbol: "envelope") {
                            TextField("equipe@roots.com", text: $email)
                                .textContentType(.username).keyboardType(.emailAddress)
                                .textInputAutocapitalization(.never).autocorrectionDisabled()
                        }
                        labeledField("SENHA", symbol: "lock") {
                            SecureField("Sua senha", text: $password).textContentType(.password)
                        }
                    }

                    if let message = errorMessage ?? notice {
                        Label(message, systemImage: "exclamationmark.circle.fill")
                            .font(.system(size: 12, weight: .medium)).foregroundStyle(.red)
                            .fixedSize(horizontal: false, vertical: true)
                    }

                    Button { Task { await submit() } } label: {
                        HStack(spacing: 9) {
                            if isSubmitting { ProgressView().tint(.white) }
                            Text(isSubmitting ? "A validar…" : "Entrar no painel")
                            if !isSubmitting { Image(systemName: "arrow.right") }
                        }
                        .font(.system(size: 15, weight: .heavy, design: .rounded)).foregroundStyle(.white)
                        .frame(maxWidth: .infinity, minHeight: 54)
                        .background(RootsTheme.plum, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
                    }
                    .disabled(isSubmitting || email.isEmpty || password.isEmpty)
                    .opacity((isSubmitting || email.isEmpty || password.isEmpty) ? 0.62 : 1)

                    Text("Cada operação fica registada com funcionário e horário. Ajustes de saldo exigem justificativa.")
                        .font(.system(size: 11)).foregroundStyle(RootsTheme.muted).lineSpacing(3)
                }
                .padding(21)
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
        .navigationTitle("Equipe")
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
            ToolbarItem(placement: .topBarLeading) {
                Button(action: onCancel) {
                    Label("Cliente", systemImage: "chevron.left")
                        .font(.system(size: 13, weight: .bold, design: .rounded))
                        .foregroundStyle(RootsTheme.plum)
                }
                .accessibilityLabel("Voltar ao login do cliente")
            }
        }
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

    private func submit() async {
        isSubmitting = true
        errorMessage = nil
        defer { isSubmitting = false }
        do {
            try await appModel.api.login(email: email, password: password)
            if !(await onLogin()) { errorMessage = "Não foi possível abrir o painel. Tente novamente." }
        } catch {
            errorMessage = error.localizedDescription
        }
    }
}

private struct StaffDashboardView: View {
    let onLogout: () -> Void

    @Environment(AppModel.self) private var appModel
    @State private var dashboard: StaffDashboard
    @State private var memberCode = ""
    @State private var member: StaffMember?
    @State private var quantity = 1
    @State private var isBusy = false
    @State private var isShowingScanner = false
    @State private var isShowingAdjustment = false
    @State private var errorMessage: String?
    @State private var successMessage: String?
    @State private var showConfetti = false
    @State private var pending = PendingOperation()

    init(dashboard: StaffDashboard, onLogout: @escaping () -> Void) {
        self.onLogout = onLogout
        _dashboard = State(initialValue: dashboard)
    }

    var body: some View {
        TabView {
            NavigationStack { overviewTab }
                .tabItem { Label("Insights", systemImage: "chart.bar.fill") }
            NavigationStack { activityTab }
                .tabItem { Label("Atividade", systemImage: "clock.arrow.circlepath") }
            NavigationStack { scanTab }
                .tabItem { Label("Escanear", systemImage: "qrcode.viewfinder") }
            NavigationStack { PromotionManagementView() }
                .tabItem { Label("Promoções", systemImage: "megaphone.fill") }
            NavigationStack { settingsTab }
                .tabItem { Label("Ajustes", systemImage: "gearshape.fill") }
        }
        .tint(RootsTheme.plum)
        .background(RootsTheme.cream.ignoresSafeArea())
        .overlay {
            if showConfetti { ConfettiOverlay() }
        }
        .fullScreenCover(isPresented: $isShowingScanner) {
            QRScannerSheet { scannedCode in
                isShowingScanner = false
                memberCode = scannedCode
                member = nil
                Task { await lookupMember() }
            }
        }
        .sheet(isPresented: $isShowingAdjustment) {
            if let member {
                AdjustmentSheet(member: member) { delta, note in
                    await adjust(member: member, delta: delta, note: note)
                }
                .presentationDetents([.medium])
            }
        }
        .alert("Operação", isPresented: Binding(
            get: { errorMessage != nil || successMessage != nil },
            set: { if !$0 { errorMessage = nil; successMessage = nil } }
        )) {
            Button("OK", role: .cancel) { errorMessage = nil; successMessage = nil }
        } message: {
            Text(errorMessage ?? successMessage ?? "")
        }
        .task { await refreshDashboard() }
    }

    private var overviewTab: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 18) {
                BrandEyebrow(text: "ROOTS · VISÃO DA EQUIPE")
                Text("Bom turno.").font(.system(size: 31, weight: .heavy, design: .rounded)).foregroundStyle(RootsTheme.plum)
                Text("Indicadores do programa de fidelidade.").font(.system(size: 12)).foregroundStyle(RootsTheme.muted)
                dashboardMetrics
                Button { isShowingScanner = true } label: {
                    Label("Registar uma compra", systemImage: "qrcode.viewfinder").frame(maxWidth: .infinity, minHeight: 48)
                }.buttonStyle(BrandButtonStyle())
                Text("10 cafés elegíveis = 1 café padrão grátis")
                    .font(.system(size: 12, weight: .medium)).foregroundStyle(RootsTheme.muted)
            }.padding(18).frame(maxWidth: 620).frame(maxWidth: .infinity)
        }
        .background(RootsTheme.cream.ignoresSafeArea())
        .navigationTitle("Insights").navigationBarTitleDisplayMode(.inline)
    }

    private var activityTab: some View {
        ScrollView { activitySection.padding(18).frame(maxWidth: 620).frame(maxWidth: .infinity) }
            .background(RootsTheme.cream.ignoresSafeArea())
            .navigationTitle("Atividade recente").navigationBarTitleDisplayMode(.inline)
            .refreshable { await refreshDashboard() }
    }

    private var scanTab: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                BrandEyebrow(text: "OPERAÇÃO DO BALCÃO")
                Text("Validar cartão").font(.system(size: 28, weight: .heavy, design: .rounded)).foregroundStyle(RootsTheme.plum)
                scannerAndLookup
                if isBusy && member == nil {
                    HStack(spacing: 10) {
                        ProgressView().tint(RootsTheme.plum)
                        Text("A procurar o cartão…").font(.system(size: 12, weight: .medium)).foregroundStyle(RootsTheme.muted)
                    }
                    .frame(maxWidth: .infinity, alignment: .center)
                    .padding(16)
                }
                if let member { memberActions(member) }
                Text("O QR identifica o cartão. Só confirme o selo depois da compra.")
                    .font(.system(size: 11)).foregroundStyle(RootsTheme.muted)
            }.padding(18).frame(maxWidth: 620).frame(maxWidth: .infinity)
        }
        .background(RootsTheme.cream.ignoresSafeArea())
        .navigationTitle("Escanear e validar").navigationBarTitleDisplayMode(.inline)
    }

    private var settingsTab: some View {
        Form {
            Section("Regra de fidelidade") {
                LabeledContent("Meta", value: "10 cafés elegíveis")
                LabeledContent("Recompensa", value: "1 café padrão grátis")
                Text("Bebidas premium e extras ficam fora da recompensa.")
                    .font(.system(size: 12)).foregroundStyle(RootsTheme.muted)
            }
            Section("Auditoria") {
                Text("Compras, resgates e correções ficam registados com horário e funcionário. Correções exigem justificativa.")
                    .font(.system(size: 12)).foregroundStyle(RootsTheme.muted)
            }
            Section {
                Button(role: .destructive) { Task { await logout() } } label: {
                    Label("Sair da equipe", systemImage: "rectangle.portrait.and.arrow.right")
                }
            }
        }
        .scrollContentBackground(.hidden).background(RootsTheme.cream)
        .navigationTitle("Configurações").navigationBarTitleDisplayMode(.inline)
    }

    private var dashboardMetrics: some View {
        LazyVGrid(columns: [GridItem(.flexible()), GridItem(.flexible())], spacing: 10) {
            MetricTile(title: "Cartões emitidos", value: "\(dashboard.summary.members)", symbol: "person.crop.rectangle.stack.fill")
            MetricTile(title: "Compras registadas", value: "\(dashboard.summary.purchases)", symbol: "cup.and.saucer.fill")
            MetricTile(title: "Clientes recorrentes", value: "\(dashboard.summary.repeatRate)%", symbol: "arrow.clockwise")
            MetricTile(title: "Recompensas", value: "\(dashboard.summary.rewards)", symbol: "gift.fill")
        }
    }

    private var scannerAndLookup: some View {
        RootsCardSurface {
            VStack(alignment: .leading, spacing: 12) {
                Text("Ler cartão")
                    .font(.system(size: 19, weight: .heavy, design: .rounded))
                    .foregroundStyle(RootsTheme.plum)
                Text("A câmera abre assim que tocar no scanner. Depois da leitura, o cartão e as ações aparecem aqui automaticamente.")
                    .font(.system(size: 12))
                    .foregroundStyle(RootsTheme.muted)
                Button {
                    isShowingScanner = true
                } label: {
                    Label("Escanear cartão", systemImage: "qrcode.viewfinder")
                        .frame(maxWidth: .infinity, minHeight: 44)
                }
                .buttonStyle(.bordered)
                .tint(RootsTheme.plum)

                HStack(spacing: 8) {
                    TextField("Código do cartão", text: $memberCode)
                        .textInputAutocapitalization(.never)
                        .autocorrectionDisabled()
                        .padding(.horizontal, 12)
                        .frame(height: 46)
                        .background(RootsTheme.cream, in: RoundedRectangle(cornerRadius: 12))
                    Button {
                        Task { await lookupMember() }
                    } label: {
                        if isBusy { ProgressView() } else { Text("Buscar") }
                    }
                    .buttonStyle(.borderedProminent)
                    .tint(RootsTheme.plum)
                    .disabled(isBusy || memberCode.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
                }

                if let errorMessage {
                    Label(errorMessage, systemImage: "exclamationmark.circle.fill")
                        .font(.footnote)
                        .foregroundStyle(.red)
                        .fixedSize(horizontal: false, vertical: true)
                }
                if let successMessage {
                    Label(successMessage, systemImage: "checkmark.circle.fill")
                        .font(.footnote.weight(.semibold))
                        .foregroundStyle(RootsTheme.plum)
                        .fixedSize(horizontal: false, vertical: true)
                }
            }
        }
    }

    @ViewBuilder
    private func memberActions(_ member: StaffMember) -> some View {
        RootsCardSurface {
            VStack(alignment: .leading, spacing: 13) {
                HStack(spacing: 10) {
                    Image(systemName: "person.crop.rectangle.fill")
                        .font(.system(size: 20, weight: .semibold))
                        .foregroundStyle(RootsTheme.plum)
                        .frame(width: 42, height: 42)
                        .background(RootsTheme.lilac, in: Circle())
                    VStack(alignment: .leading, spacing: 3) {
                        Text([member.firstName, member.lastName].compactMap { $0 }.joined(separator: " ").isEmpty ? "Membro Roots" : [member.firstName, member.lastName].compactMap { $0 }.joined(separator: " "))
                            .font(.system(size: 15, weight: .heavy, design: .rounded)).foregroundStyle(RootsTheme.ink)
                        Text(member.email ?? "Cartão \(member.memberCode.prefix(8))…")
                            .font(.system(size: 10, weight: .medium)).foregroundStyle(RootsTheme.muted)
                    }
                    Spacer()
                    Button { self.member = nil; memberCode = "" } label: {
                        Image(systemName: "xmark.circle.fill").foregroundStyle(RootsTheme.muted)
                    }
                    .accessibilityLabel("Fechar cartão")
                }

                Divider().overlay(RootsTheme.plum.opacity(0.08))
                HStack(alignment: .center) {
                    VStack(alignment: .leading, spacing: 4) {
                        Text("SALDO DO CARTÃO")
                            .font(.system(size: 9, weight: .heavy, design: .rounded))
                            .tracking(1)
                            .foregroundStyle(RootsTheme.muted)
                        Text("\(member.balance) selos")
                            .font(.system(size: 22, weight: .heavy, design: .rounded))
                            .foregroundStyle(RootsTheme.plum)
                    }
                    Spacer()
                    if member.balance >= member.rewardStamps {
                        Label("Recompensa pronta", systemImage: "gift.fill")
                            .font(.system(size: 10, weight: .bold))
                            .foregroundStyle(RootsTheme.plum)
                    }
                }

                Stepper("Cafés elegíveis: \(quantity)", value: $quantity, in: 1...20)
                    .font(.system(size: 13, weight: .medium))
                Button {
                    Task { await recordPurchase(for: member) }
                } label: {
                    HStack {
                        if isBusy { ProgressView().tint(.white) }
                        Text("Adicionar \(quantity == 1 ? "selo" : "selos")")
                    }
                }
                .buttonStyle(BrandButtonStyle())
                .disabled(isBusy)

                if member.balance >= member.rewardStamps {
                    Button {
                        Task { await redeem(member: member) }
                    } label: {
                        Label("Resgatar café grátis", systemImage: "gift.fill")
                            .frame(maxWidth: .infinity, minHeight: 44)
                    }
                    .buttonStyle(.bordered)
                    .tint(RootsTheme.plum)
                    .disabled(isBusy)
                }

                Button { isShowingAdjustment = true } label: {
                    Label("Adicionar ou remover selo", systemImage: "slider.horizontal.3")
                        .frame(maxWidth: .infinity, minHeight: 42)
                }
                .buttonStyle(.bordered)
                .tint(RootsTheme.plum)
                .disabled(isBusy)
                Text("Correções pedem justificativa e ficam no histórico.")
                    .font(.system(size: 10)).foregroundStyle(RootsTheme.muted)
            }
        }
    }

    private var activitySection: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text("Atividade recente")
                .font(.system(size: 19, weight: .heavy, design: .rounded))
                .foregroundStyle(RootsTheme.plum)
            if dashboard.recent.isEmpty {
                Text("Ainda não há atividade registada.")
                    .font(.system(size: 12))
                    .foregroundStyle(RootsTheme.muted)
            } else {
                ForEach(dashboard.recent) { event in
                    HStack(spacing: 12) {
                        Image(systemName: event.eventType == "redemption" ? "gift.fill" : "cup.and.saucer.fill")
                            .foregroundStyle(event.stampsDelta < 0 ? RootsTheme.coral : RootsTheme.plum)
                            .frame(width: 34, height: 34)
                            .background(RootsTheme.lilac, in: Circle())
                        VStack(alignment: .leading, spacing: 3) {
                            Text(event.title).font(.system(size: 12, weight: .bold))
                            Text(event.auditLine)
                                .font(.system(size: 10))
                                .foregroundStyle(RootsTheme.muted)
                        }
                        Spacer()
                        Text("\(event.stampsDelta > 0 ? "+" : "")\(event.stampsDelta)")
                            .font(.system(size: 13, weight: .heavy, design: .rounded))
                            .foregroundStyle(event.stampsDelta < 0 ? RootsTheme.coral : RootsTheme.plum)
                    }
                    .padding(12)
                    .background(RootsTheme.paper, in: RoundedRectangle(cornerRadius: 14))
                }
            }
        }
    }

    private func lookupMember() async {
        let clean = memberCode.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !clean.isEmpty else { return }
        isBusy = true
        errorMessage = nil
        successMessage = nil
        member = nil
        defer { isBusy = false }
        do {
            member = try await appModel.api.staffMember(code: clean)
            pending.settle()
        } catch {
            errorMessage = error.localizedDescription
        }
    }

    private func recordPurchase(for member: StaffMember) async {
        isBusy = true
        errorMessage = nil
        successMessage = nil
        defer { isBusy = false }
        do {
            let result = try await appModel.api.addPurchase(code: member.memberCode, quantity: quantity, idempotencyKey: pending.key(for: "purchase|\(member.memberCode)|\(quantity)"))
            pending.settle()
            successMessage = result.rewardUnlocked ? "Recompensa desbloqueada! Um café padrão está pronto para resgate." : "Compra registada · saldo atualizado para \(result.balance) selos."
            if result.rewardUnlocked { celebrate() }
            await refreshMemberAndDashboard(code: member.memberCode)
        } catch {
            if (error as? APIError)?.isRejection == true { pending.settle() }
            errorMessage = error.localizedDescription
        }
    }

    private func redeem(member: StaffMember) async {
        isBusy = true
        errorMessage = nil
        successMessage = nil
        defer { isBusy = false }
        do {
            let result = try await appModel.api.redeem(code: member.memberCode, idempotencyKey: pending.key(for: "redeem|\(member.memberCode)"))
            pending.settle()
            successMessage = "Café grátis resgatado. Saldo restante: \(result.balance) selos."
            await refreshMemberAndDashboard(code: member.memberCode)
        } catch {
            if (error as? APIError)?.isRejection == true { pending.settle() }
            errorMessage = error.localizedDescription
        }
    }

    private func adjust(member: StaffMember, delta: Int, note: String) async {
        isBusy = true
        errorMessage = nil
        successMessage = nil
        defer { isBusy = false }
        do {
            let result = try await appModel.api.adjust(code: member.memberCode, delta: delta, note: note, idempotencyKey: pending.key(for: "adjust|\(member.memberCode)|\(delta)|\(note)"))
            pending.settle()
            successMessage = "Ajuste registado no histórico. Novo saldo: \(result.balance)."
            isShowingAdjustment = false
            await refreshMemberAndDashboard(code: member.memberCode)
        } catch {
            if (error as? APIError)?.isRejection == true { pending.settle() }
            errorMessage = error.localizedDescription
        }
    }

    private func refreshMemberAndDashboard(code: String) async {
        async let freshMember = appModel.api.staffMember(code: code)
        async let freshDashboard = appModel.api.staffDashboard()
        if let newMember = try? await freshMember { member = newMember }
        if let newDashboard = try? await freshDashboard { dashboard = newDashboard }
    }

    private func refreshDashboard() async {
        if let latest = try? await appModel.api.staffDashboard() { dashboard = latest }
    }

    private func logout() async {
        try? await appModel.api.logout()
        onLogout()
    }

    private func celebrate() {
        showConfetti = true
        Task { @MainActor in
            try? await Task.sleep(for: .seconds(2.4))
            showConfetti = false
        }
    }
}

private struct MetricTile: View {
    let title: String
    let value: String
    let symbol: String

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            Image(systemName: symbol)
                .foregroundStyle(RootsTheme.plum)
            Text(title.uppercased())
                .font(.system(size: 8, weight: .heavy, design: .rounded))
                .tracking(0.7)
                .foregroundStyle(RootsTheme.muted)
            Text(value)
                .font(.system(size: 24, weight: .heavy, design: .rounded))
                .foregroundStyle(RootsTheme.plum)
                .contentTransition(.numericText())
        }
        .frame(maxWidth: .infinity, minHeight: 88, alignment: .leading)
        .padding(13)
        .background(RootsTheme.paper, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
    }
}

private struct AdjustmentSheet: View {
    let member: StaffMember
    let onSave: (Int, String) async -> Void

    @Environment(\.dismiss) private var dismiss
    @State private var delta = -1
    @State private var note = ""
    @State private var isSaving = false

    var body: some View {
        NavigationStack {
            Form {
                Section("Saldo atual") {
                    LabeledContent("Selos", value: "\(member.balance)")
                }
                Section("Ajuste auditável") {
                    Picker("Operação", selection: $delta) {
                        Text("Remover 1 selo").tag(-1)
                        Text("Adicionar 1 selo").tag(1)
                    }
                    TextField("Justificativa obrigatória", text: $note, axis: .vertical)
                        .lineLimit(2...4)
                }
                Section {
                    Button {
                        Task {
                            isSaving = true
                            await onSave(delta, note.trimmingCharacters(in: .whitespacesAndNewlines))
                            isSaving = false
                        }
                    } label: {
                        HStack {
                            Spacer()
                            if isSaving { ProgressView() }
                            Text("Guardar ajuste")
                            Spacer()
                        }
                    }
                    .disabled(isSaving || note.trimmingCharacters(in: .whitespacesAndNewlines).count < 3 || (delta < 0 && member.balance + delta < 0))
                }
            }
            .scrollContentBackground(.hidden)
            .background(RootsTheme.cream)
            .navigationTitle("Corrigir saldo")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Fechar") { dismiss() }
                }
            }
        }
    }
}

private struct ConfettiOverlay: View {
    private let start = Date()
    private let colors = [RootsTheme.plum, RootsTheme.plumLight, RootsTheme.peach, RootsTheme.coral, RootsTheme.lilac]

    var body: some View {
        TimelineView(.animation(minimumInterval: 1 / 30, paused: false)) { timeline in
            Canvas { context, size in
                let elapsed = timeline.date.timeIntervalSince(start)
                for index in 0..<42 {
                    let phase = (elapsed + Double(index % 13) * 0.035) / 2.2
                    guard phase >= 0 && phase <= 1 else { continue }
                    let baseX = Double((index * 67 + 21) % max(Int(size.width), 1))
                    let x = baseX + sin(elapsed * 3 + Double(index)) * 18
                    let y = phase * Double(size.height) - 20
                    var fragment = context
                    fragment.translateBy(x: x, y: y)
                    fragment.rotate(by: .degrees(elapsed * Double(index % 4 + 2) * 90))
                    let rect = CGRect(x: -3, y: -5, width: 6, height: 10)
                    fragment.fill(Path(roundedRect: rect, cornerRadius: 2), with: .color(colors[index % colors.count]))
                }
            }
        }
        .ignoresSafeArea()
        .allowsHitTesting(false)
        .accessibilityHidden(true)
    }
}

private struct PromotionManagementView: View {
    @Environment(AppModel.self) private var appModel
    @State private var promotions: [Promotion] = []
    @State private var title = ""
    @State private var message = ""
    @State private var isLoading = false
    @State private var errorMessage: String?
    @State private var successMessage: String?

    var body: some View {
        Form {
            Section("Nova promoção") {
                TextField("Título", text: $title)
                TextField("Mensagem", text: $message, axis: .vertical).lineLimit(2...4)
                Button {
                    Task { await create() }
                } label: {
                    HStack { Spacer(); if isLoading { ProgressView() }; Text("Criar promoção"); Spacer() }
                }
                .disabled(isLoading || title.trimmingCharacters(in: .whitespaces).count < 2 || message.trimmingCharacters(in: .whitespaces).count < 2)
            }

            if let errorMessage {
                Section { Label(errorMessage, systemImage: "exclamationmark.circle.fill").foregroundStyle(.red) }
            }
            if let successMessage {
                Section { Label(successMessage, systemImage: "checkmark.circle.fill").foregroundStyle(RootsTheme.plum) }
            }

            Section("Promoções cadastradas") {
                if promotions.isEmpty {
                    Text("Nenhuma promoção criada.").foregroundStyle(RootsTheme.muted)
                }
                ForEach(promotions) { promotion in
                    VStack(alignment: .leading, spacing: 7) {
                        Toggle(isOn: Binding(
                            get: { promotion.active },
                            set: { value in Task { await setActive(promotion, active: value) } }
                        )) { Text(promotion.title).font(.system(size: 15, weight: .bold)) }
                        Text(promotion.message).font(.system(size: 12)).foregroundStyle(RootsTheme.muted)
                    }
                    .padding(.vertical, 4)
                }
            }
            Section {
                Text("As promoções são guardadas para uso na operação do programa. A publicação de notificações depende dos recursos e permissões de cada Wallet.")
                    .font(.system(size: 11)).foregroundStyle(RootsTheme.muted)
            }
        }
        .scrollContentBackground(.hidden).background(RootsTheme.cream)
        .navigationTitle("Promoções").navigationBarTitleDisplayMode(.inline)
        .task { await load() }
        .refreshable { await load() }
    }

    private func load() async {
        do { promotions = try await appModel.api.promotions().promotions }
        catch { errorMessage = error.localizedDescription }
    }

    private func create() async {
        isLoading = true; errorMessage = nil; successMessage = nil
        defer { isLoading = false }
        do {
            _ = try await appModel.api.createPromotion(title: title.trimmingCharacters(in: .whitespacesAndNewlines), message: message.trimmingCharacters(in: .whitespacesAndNewlines))
            title = ""; message = ""; successMessage = "Promoção criada."; await load()
        } catch { errorMessage = error.localizedDescription }
    }

    private func setActive(_ promotion: Promotion, active: Bool) async {
        do {
            let updated = try await appModel.api.setPromotion(promotion.id, active: active)
            if let index = promotions.firstIndex(where: { $0.id == promotion.id }) { promotions[index] = updated }
        } catch { errorMessage = error.localizedDescription; await load() }
    }
}
