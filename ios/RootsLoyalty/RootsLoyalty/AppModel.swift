import Foundation
import Observation
import UserNotifications
import UIKit

@MainActor
@Observable
final class AppModel {
    let api = APIClient()
    var member: Member?
    var customer: CustomerProfile?
    var walletAvailability: WalletAvailability?
    var isRestoring = true
    var isCreatingCard = false
    var errorMessage: String?
    var isStaffMode = false
    var celebrationID = UUID()
    var shouldOfferPushPermission = false
    private(set) var savedMemberCode: String?

    var hasSavedMemberCode: Bool { savedMemberCode != nil }

    func restoreMember() async {
        isRestoring = true
        savedMemberCode = MemberKeychain.loadCode()
        do {
            customer = try await api.customerProfile()
            member = customer?.member
            savedMemberCode = member?.memberCode
            walletAvailability = try? await api.walletAvailability()
            requestPushPermission()
            isStaffMode = false
            errorMessage = nil
        } catch {
            if (try? await api.staffDashboard()) != nil {
                isStaffMode = true
            } else {
                customer = nil
                member = nil
                errorMessage = nil
            }
        }
        isRestoring = false
    }

    func signInCustomer(email: String, password: String) async {
        isCreatingCard = true
        errorMessage = nil
        defer { isCreatingCard = false }
        do {
            try await api.customerLogin(email: email, password: password)
            try await loadCustomer()
        } catch { errorMessage = error.localizedDescription }
    }

    func registerCustomer(firstName: String, lastName: String, gender: String?, email: String, phone: String, password: String, locationOptIn: Bool) async {
        isCreatingCard = true
        errorMessage = nil
        defer { isCreatingCard = false }
        do {
            try await api.customerRegister(firstName: firstName, lastName: lastName, gender: gender, email: email, phone: phone, password: password, locationOptIn: locationOptIn, claimMemberCode: savedMemberCode)
            try await loadCustomer()
        } catch { errorMessage = error.localizedDescription }
    }

    private func loadCustomer() async throws {
        customer = try await api.customerProfile()
        member = customer?.member
        savedMemberCode = member?.memberCode
        if let savedMemberCode { try MemberKeychain.save(code: savedMemberCode) }
        walletAvailability = try? await api.walletAvailability()
        isStaffMode = false
        requestPushPermission()
    }

    func enterStaffMode() { isStaffMode = true }

    func exitStaffMode() {
        isStaffMode = false
        errorMessage = nil
    }

    func signOutCustomer() async {
        try? await api.logoutCustomer()
        customer = nil
        member = nil
        savedMemberCode = nil
        MemberKeychain.clear()
        isStaffMode = false
    }

    func refreshMember() async {
        do {
            customer = try await api.customerProfile()
            member = customer?.member
            walletAvailability = try? await api.walletAvailability()
            errorMessage = nil
        } catch {
            errorMessage = error.localizedDescription
        }
    }

    func clearError() { errorMessage = nil }

    func celebratePushStamp() { celebrationID = UUID() }

    private func requestPushPermission() {
        guard !isStaffMode, member != nil else { return }
        let center = UNUserNotificationCenter.current()
        center.getNotificationSettings { settings in
            DispatchQueue.main.async {
                switch settings.authorizationStatus {
                case .authorized, .provisional, .ephemeral:
                    UIApplication.shared.registerForRemoteNotifications()
                case .notDetermined:
                    guard !UserDefaults.standard.bool(forKey: "rootsPushPermissionPromptHandled") else { return }
                    self.shouldOfferPushPermission = true
                default:
                    break
                }
            }
        }
    }

    func enablePushNotifications() {
        shouldOfferPushPermission = false
        UserDefaults.standard.set(true, forKey: "rootsPushPermissionPromptHandled")
        UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound, .badge]) { granted, _ in
            guard granted else { return }
            DispatchQueue.main.async { UIApplication.shared.registerForRemoteNotifications() }
        }
    }

    func deferPushNotifications() {
        shouldOfferPushPermission = false
        UserDefaults.standard.set(true, forKey: "rootsPushPermissionPromptHandled")
    }
}
