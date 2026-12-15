import Foundation

struct APIClient {
    private let baseURL: URL
    private let session: URLSession
    private let encoder = JSONEncoder()
    private let decoder = JSONDecoder()

    init() {
        let configured = Bundle.main.object(forInfoDictionaryKey: "API_BASE_URL") as? String ?? "http://localhost:3000"
        baseURL = URL(string: configured.trimmingCharacters(in: CharacterSet(charactersIn: "/")))!
        session = .shared
    }

    func walletAvailability() async throws -> WalletAvailability {
        try await get("/api/wallet/status")
    }

    func applePass(memberID: String) async throws -> Data {
        let (data, response) = try await session.data(for: makeRequest(path: "/api/wallet/apple/\(memberID)"))
        try validate(response: response, data: data)
        return data
    }

    func hostedApplePassURL(memberID: String) async throws -> URL {
        var request = makeRequest(path: "/api/wallet/apple/\(memberID)")
        request.setValue("application/json", forHTTPHeaderField: "Accept")
        let (data, response) = try await session.data(for: request)
        try validate(response: response, data: data)
        return try decoder.decode(HostedApplePassLink.self, from: data).url
    }

    func login(email: String, password: String) async throws {
        let _: EmptyResponse = try await post("/api/auth/login", body: ["email": email, "password": password])
    }

    func customerLogin(email: String, password: String) async throws {
        let _: EmptyResponse = try await post("/api/customer/auth/login", body: ["email": email, "password": password])
    }

    func customerRegister(firstName: String, lastName: String, gender: String?, email: String, phone: String, password: String, locationOptIn: Bool, claimMemberCode: String?) async throws {
        let body = CustomerRegistrationRequest(firstName: firstName, lastName: lastName, gender: gender, email: email, phone: phone, password: password, locationOptIn: locationOptIn, claimMemberCode: claimMemberCode)
        let _: EmptyResponse = try await post("/api/customer/auth/register", body: body)
    }

    func customerProfile() async throws -> CustomerProfile { try await get("/api/customer/me") }

    func customerPromotions() async throws -> PromotionEnvelope { try await get("/api/customer/promotions") }

    func customerActivity() async throws -> CustomerActivityResponse { try await get("/api/customer/activity") }

    func registerPushToken(_ token: String) async throws {
        let _: EmptyResponse = try await post("/api/customer/push-token", body: ["token": token])
    }

    func logoutCustomer() async throws {
        let _: EmptyResponse = try await post("/api/customer/auth/logout", body: Optional<String>.none)
    }

    func logout() async throws {
        let _: EmptyResponse = try await post("/api/auth/logout", body: Optional<String>.none)
    }

    func staffMember(code: String) async throws -> StaffMember {
        var components = URLComponents(url: endpoint("/api/staff/member"), resolvingAgainstBaseURL: false)!
        components.queryItems = [URLQueryItem(name: "code", value: code)]
        var request = URLRequest(url: components.url!)
        request.httpMethod = "GET"
        let (data, response) = try await session.data(for: request)
        try validate(response: response, data: data)
        return try decoder.decode(StaffMember.self, from: data)
    }

    func staffDashboard() async throws -> StaffDashboard {
        try await get("/api/staff/dashboard")
    }

    func promotions() async throws -> PromotionEnvelope { try await get("/api/staff/promotions") }

    func createPromotion(title: String, message: String) async throws -> Promotion {
        try await post("/api/staff/promotions", body: PromotionRequest(title: title, message: message, active: true))
    }

    func setPromotion(_ id: String, active: Bool) async throws -> Promotion {
        var request = makeRequest(path: "/api/staff/promotions/\(id)")
        request.httpMethod = "PATCH"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.httpBody = try encoder.encode(PromotionStateRequest(active: active))
        let (data, response) = try await session.data(for: request)
        try validate(response: response, data: data)
        return try decoder.decode(Promotion.self, from: data)
    }

    func addPurchase(code: String, quantity: Int, idempotencyKey: String) async throws -> PurchaseResult {
        try await post("/api/staff/purchase", body: PurchaseRequest(code: code, quantity: quantity), idempotencyKey: idempotencyKey)
    }

    func redeem(code: String, idempotencyKey: String) async throws -> BalanceResult {
        try await post("/api/staff/redeem", body: ["code": code], idempotencyKey: idempotencyKey)
    }

    func adjust(code: String, delta: Int, note: String, idempotencyKey: String) async throws -> BalanceResult {
        try await post("/api/staff/adjust", body: AdjustmentRequest(code: code, delta: delta, note: note), idempotencyKey: idempotencyKey)
    }

    private func get<Response: Decodable>(_ path: String) async throws -> Response {
        let (data, response) = try await session.data(for: makeRequest(path: path))
        try validate(response: response, data: data)
        return try decoder.decode(Response.self, from: data)
    }

    private func post<Response: Decodable, Body: Encodable>(
        _ path: String,
        body: Body,
        idempotencyKey: String? = nil
    ) async throws -> Response {
        var request = makeRequest(path: path)
        request.httpMethod = "POST"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        if let idempotencyKey { request.setValue(idempotencyKey, forHTTPHeaderField: "Idempotency-Key") }
        request.httpBody = try encoder.encode(body)
        let (data, response) = try await session.data(for: request)
        try validate(response: response, data: data)
        return try decoder.decode(Response.self, from: data)
    }

    private func makeRequest(path: String) -> URLRequest {
        var request = URLRequest(url: endpoint(path))
        request.setValue("application/json", forHTTPHeaderField: "Accept")
        request.timeoutInterval = 20
        return request
    }

    private func endpoint(_ path: String) -> URL {
        URL(string: path, relativeTo: baseURL)!.absoluteURL
    }

    private func validate(response: URLResponse, data: Data) throws {
        guard let http = response as? HTTPURLResponse else { throw APIError.server("Resposta inválida do servidor.", status: nil) }
        guard (200..<300).contains(http.statusCode) else {
            let message = try? decoder.decode(APIErrorResponse.self, from: data).error
            throw APIError.server(message ?? "O pedido não foi concluído (\(http.statusCode)).", status: http.statusCode)
        }
    }
}

private struct PurchaseRequest: Encodable {
    let code: String
    let quantity: Int
}

private struct AdjustmentRequest: Encodable {
    let code: String
    let delta: Int
    let note: String
}

private struct CustomerRegistrationRequest: Encodable {
    let firstName: String; let lastName: String; let gender: String?; let email: String; let phone: String
    let password: String; let locationOptIn: Bool; let claimMemberCode: String?
}
private struct PromotionRequest: Encodable { let title: String; let message: String; let active: Bool }
private struct PromotionStateRequest: Encodable { let active: Bool }
struct PromotionEnvelope: Decodable { let promotions: [Promotion] }

private struct HostedApplePassLink: Decodable {
    let url: URL
}

/// Remembers the idempotency key of an operation whose outcome is unknown (lost response or server
/// error), so tapping again cannot record the same stamps twice.
struct PendingOperation {
    private var signature: String?
    private var key = ""

    mutating func key(for signature: String) -> String {
        if self.signature != signature {
            self.signature = signature
            key = UUID().uuidString
        }
        return key
    }

    /// Call once the result is known: a definitive response, or the card's balance read again.
    mutating func settle() { signature = nil }
}

enum APIError: LocalizedError {
    case server(String, status: Int?)

    /// The server answered and refused the request, so nothing was recorded.
    var isRejection: Bool {
        if case .server(_, let status?) = self { return status < 500 }
        return false
    }

    var errorDescription: String? {
        switch self {
        case .server(let message, _): message
        }
    }
}
