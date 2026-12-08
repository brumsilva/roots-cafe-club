import Foundation

struct Member: Decodable, Identifiable, Equatable {
    let id: String
    let memberCode: String
    let balance: Int
    let rewardStamps: Int
    let locationOptIn: Bool

    enum CodingKeys: String, CodingKey {
        case id, balance, rewardStamps
        case memberCode = "member_code"
        case locationOptIn = "location_opt_in"
    }

    var rewardIsReady: Bool { balance >= rewardStamps }
    var progressBalance: Int { min(balance, rewardStamps) }
}

struct CustomerProfile: Decodable {
    let id: String
    let firstName: String
    let lastName: String
    let gender: String?
    let email: String
    let phone: String
    let member: Member

    enum CodingKeys: String, CodingKey {
        case id, gender, email, phone, member
        case firstName = "first_name"
        case lastName = "last_name"
    }
}

struct CustomerActivityResponse: Decodable { let events: [CustomerEvent] }
struct CustomerEvent: Decodable, Identifiable {
    let id: String
    let eventType: String
    let stampsDelta: Int
    let note: String?
    let createdAt: String
    enum CodingKeys: String, CodingKey {
        case id, note
        case eventType = "event_type"
        case stampsDelta = "stamps_delta"
        case createdAt = "created_at"
    }
}

struct Promotion: Decodable, Identifiable {
    let id: String
    let title: String
    let message: String
    let startsAt: String?
    let endsAt: String?
    var active: Bool
    enum CodingKeys: String, CodingKey {
        case id, title, message, active
        case startsAt = "starts_at"
        case endsAt = "ends_at"
    }
}

struct WalletAvailability: Decodable {
    let apple: Bool
    let appleHosted: Bool
    let google: Bool

    enum CodingKeys: String, CodingKey {
        case apple, google
        case appleHosted = "appleHosted"
    }
}

struct StaffMember: Decodable, Identifiable, Equatable {
    let id: String
    let memberCode: String
    let balance: Int
    let rewardStamps: Int
    let firstName: String?
    let lastName: String?
    let email: String?

    enum CodingKeys: String, CodingKey {
        case id, balance, rewardStamps, email
        case memberCode = "member_code"
        case firstName = "first_name"
        case lastName = "last_name"
    }
}

struct StaffDashboard: Decodable {
    let summary: Summary
    let recent: [ActivityEvent]

    struct Summary: Decodable {
        let members: Int
        let purchases: Int
        let rewards: Int
        let repeatRate: Int
        let estimatedRewardCostEur: Double?

        enum CodingKeys: String, CodingKey {
            case members, purchases, rewards
            case repeatRate = "repeat_rate"
            case estimatedRewardCostEur = "estimated_reward_cost_eur"
        }
    }
}

struct ActivityEvent: Decodable, Identifiable {
    let id: String
    let eventType: String
    let stampsDelta: Int
    let note: String
    let createdAt: String
    let memberCode: String
    let staffEmail: String?

    enum CodingKeys: String, CodingKey {
        case id, note
        case eventType = "event_type"
        case stampsDelta = "stamps_delta"
        case createdAt = "created_at"
        case memberCode = "member_code"
        case staffEmail = "staff_email"
    }

    var title: String {
        switch eventType {
        case "purchase": "Café registado"
        case "redemption": "Recompensa resgatada"
        default: "Ajuste de saldo"
        }
    }

    var auditLine: String {
        let email = staffEmail ?? "equipe Roots"
        let date = ISO8601DateFormatter().date(from: createdAt)
        let time = date.map { DateFormatter.localizedString(from: $0, dateStyle: .short, timeStyle: .short) } ?? createdAt
        return "\(memberCode.prefix(8))… · \(email) · \(time)"
    }
}

struct PurchaseResult: Decodable {
    let balance: Int
    let rewardStamps: Int
    let awarded: Int
    let rewardReady: Bool
    let rewardUnlocked: Bool
}

struct BalanceResult: Decodable {
    let balance: Int
    let rewardStamps: Int
}

struct EmptyResponse: Decodable {
    let ok: Bool?
}

struct APIErrorResponse: Decodable {
    let error: String?
}
