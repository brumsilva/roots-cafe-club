import SwiftUI
import UserNotifications
import AudioToolbox

@MainActor
final class RootsAppDelegate: NSObject, UIApplicationDelegate, UNUserNotificationCenterDelegate {
    static var onPushOpened: (() -> Void)?
    static var onDeviceToken: ((String) -> Void)?

    func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool {
        UNUserNotificationCenter.current().delegate = self
        return true
    }

    func application(_ application: UIApplication, didRegisterForRemoteNotificationsWithDeviceToken deviceToken: Data) {
        Self.onDeviceToken?(deviceToken.map { String(format: "%02x", $0) }.joined())
    }

    func application(_ application: UIApplication, didFailToRegisterForRemoteNotificationsWithError error: Error) {
        print("Push registration unavailable: \(error.localizedDescription)")
    }

    func userNotificationCenter(_ center: UNUserNotificationCenter, didReceive response: UNNotificationResponse) async {
        Self.onPushOpened?()
    }

    func userNotificationCenter(_ center: UNUserNotificationCenter, willPresent notification: UNNotification) async -> UNNotificationPresentationOptions {
        [.banner, .sound]
    }
}

@main
struct RootsLoyaltyApp: App {
    @UIApplicationDelegateAdaptor(RootsAppDelegate.self) private var appDelegate
    @State private var appModel = AppModel()

    var body: some Scene {
        WindowGroup {
            RootView()
                .environment(appModel)
                .tint(RootsTheme.plum)
                .task { await appModel.restoreMember() }
                .onReceive(NotificationCenter.default.publisher(for: .rootsPushOpened)) { _ in
                    Task {
                        await appModel.refreshMember()
                        appModel.celebratePushStamp()
                    }
                }
                .onReceive(NotificationCenter.default.publisher(for: .rootsDeviceToken)) { notification in
                    guard let token = notification.object as? String else { return }
                    Task { try? await appModel.api.registerPushToken(token) }
                }
                .onAppear {
                    RootsAppDelegate.onPushOpened = { NotificationCenter.default.post(name: .rootsPushOpened, object: nil) }
                    RootsAppDelegate.onDeviceToken = { token in NotificationCenter.default.post(name: .rootsDeviceToken, object: token) }
                }
        }
    }
}

extension Notification.Name {
    static let rootsPushOpened = Notification.Name("roots.push.opened")
    static let rootsDeviceToken = Notification.Name("roots.push.device-token")
}

private struct RootView: View {
    @Environment(AppModel.self) private var appModel

    var body: some View {
        Group {
            if appModel.isRestoring {
                ProgressView("A preparar o seu clube…")
                    .tint(RootsTheme.plum)
            } else if appModel.isStaffMode {
                NavigationStack { StaffPortalView(onExit: { appModel.exitStaffMode() }) }
            } else if appModel.member != nil {
                CustomerTabsView()
            } else {
                OnboardingView()
            }
        }
        .animation(.easeInOut(duration: 0.2), value: appModel.member?.id)
        .alert("Acompanhe seus selos", isPresented: Binding(
            get: { appModel.shouldOfferPushPermission },
            set: { if !$0 { appModel.deferPushNotifications() } }
        )) {
            Button("Ativar avisos") { appModel.enablePushNotifications() }
            Button("Agora não", role: .cancel) { appModel.deferPushNotifications() }
        } message: {
            Text("Avisaremos quando um selo for adicionado ao seu cartão. Ao tocar no aviso, o app abre seu progresso atualizado.")
        }
    }
}
