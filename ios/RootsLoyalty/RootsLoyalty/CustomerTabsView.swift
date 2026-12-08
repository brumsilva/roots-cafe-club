import SwiftUI
import AudioToolbox

enum CustomerTab: Hashable {
    case home
    case card
    case rewards
    case activity
    case profile
}

struct CustomerTabsView: View {
    @State private var selection: CustomerTab = .home
    @Environment(AppModel.self) private var appModel

    var body: some View {
        TabView(selection: $selection) {
            NavigationStack {
                HomeView(selection: $selection)
            }
            .tabItem { Label("Início", systemImage: "house.fill") }
            .tag(CustomerTab.home)

            NavigationStack {
                MemberCardView()
            }
            .tabItem { Label("Cartão", systemImage: "qrcode") }
            .tag(CustomerTab.card)

            NavigationStack {
                RewardsView()
            }
            .tabItem { Label("Recompensas", systemImage: "gift.fill") }
            .tag(CustomerTab.rewards)

            NavigationStack {
                CustomerActivityView()
            }
            .tabItem { Label("Atividade", systemImage: "clock.arrow.circlepath") }
            .tag(CustomerTab.activity)

            NavigationStack {
                ProfileView()
            }
            .tabItem { Label("Perfil", systemImage: "person.crop.circle") }
            .tag(CustomerTab.profile)
        }
        .background(RootsTheme.cream)
        .overlay { if showCelebration { CustomerConfettiOverlay().allowsHitTesting(false) } }
        .onChange(of: appModel.celebrationID) { _, _ in
            selection = .card
            showCelebration = true
            AudioServicesPlaySystemSound(1025)
            Task { @MainActor in
                try? await Task.sleep(for: .seconds(3))
                showCelebration = false
            }
        }
    }

    @State private var showCelebration = false
}

private struct CustomerConfettiOverlay: View {
    private let startedAt = Date()
    private let colors = [RootsTheme.plum, RootsTheme.plumLight, RootsTheme.peach, RootsTheme.coral, RootsTheme.lilac]

    var body: some View {
        TimelineView(.animation(minimumInterval: 1 / 30)) { timeline in
            Canvas { context, size in
                let elapsed = timeline.date.timeIntervalSince(startedAt)
                for index in 0..<52 {
                    let progress = (elapsed + Double(index % 17) * 0.04) / 2.8
                    guard (0...1).contains(progress) else { continue }
                    let x = Double((index * 71 + 29) % max(Int(size.width), 1)) + sin(elapsed * 3 + Double(index)) * 20
                    let y = progress * Double(size.height) - 20
                    var piece = context
                    piece.translateBy(x: x, y: y)
                    piece.rotate(by: .degrees(elapsed * Double(index % 5 + 2) * 75))
                    piece.fill(Path(roundedRect: CGRect(x: -3, y: -6, width: 6, height: 12), cornerRadius: 2), with: .color(colors[index % colors.count]))
                }
            }
        }
        .ignoresSafeArea()
        .accessibilityHidden(true)
    }
}
import SwiftUI

struct CustomerActivityView: View {
    @Environment(AppModel.self) private var appModel
    @State private var events: [CustomerEvent] = []
    @State private var isLoading = true
    @State private var errorMessage: String?

    var body: some View {
        Group {
            if isLoading && events.isEmpty {
                ProgressView("A carregar atividade…").tint(RootsTheme.plum)
            } else if let errorMessage, events.isEmpty {
                ContentUnavailableView("Atividade indisponível", systemImage: "wifi.exclamationmark", description: Text(errorMessage))
            } else if events.isEmpty {
                ContentUnavailableView("Ainda sem atividade", systemImage: "cup.and.saucer", description: Text("Suas compras e recompensas aparecerão aqui."))
            } else {
                List(events) { event in
                    HStack(spacing: 12) {
                        Image(systemName: event.stampsDelta < 0 ? "gift.fill" : "cup.and.saucer.fill")
                            .foregroundStyle(event.stampsDelta < 0 ? RootsTheme.coral : RootsTheme.plum)
                            .frame(width: 38, height: 38)
                            .background(RootsTheme.lilac, in: Circle())
                        VStack(alignment: .leading, spacing: 4) {
                            Text(title(for: event)).font(.system(size: 13, weight: .bold))
                            if let note = event.note { Text(note).font(.system(size: 11)).foregroundStyle(RootsTheme.muted) }
                            Text(formattedDate(event.createdAt)).font(.system(size: 10)).foregroundStyle(RootsTheme.muted)
                        }
                        Spacer()
                        Text("\(event.stampsDelta > 0 ? "+" : "")\(event.stampsDelta)")
                            .font(.system(size: 14, weight: .heavy, design: .rounded))
                            .foregroundStyle(event.stampsDelta < 0 ? RootsTheme.coral : RootsTheme.plum)
                    }
                    .padding(.vertical, 5)
                    .listRowBackground(RootsTheme.paper)
                }
                .scrollContentBackground(.hidden)
                .background(RootsTheme.cream)
                .refreshable { await load() }
            }
        }
        .background(RootsTheme.cream)
        .navigationTitle("Minha atividade")
        .navigationBarTitleDisplayMode(.inline)
        .task { await load() }
    }

    private func load() async {
        isLoading = true
        defer { isLoading = false }
        do { events = try await appModel.api.customerActivity().events; errorMessage = nil }
        catch { errorMessage = error.localizedDescription }
    }

    private func title(for event: CustomerEvent) -> String {
        switch event.eventType {
        case "purchase": "Café registado"
        case "redemption": "Recompensa resgatada"
        default: "Ajuste de saldo"
        }
    }

    private func formattedDate(_ value: String) -> String {
        let date = ISO8601DateFormatter().date(from: value)
        return date.map { DateFormatter.localizedString(from: $0, dateStyle: .medium, timeStyle: .short) } ?? value
    }
}
