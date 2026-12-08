import CoreImage.CIFilterBuiltins
import PassKit
import SwiftUI
import UIKit

struct MemberCardView: View {
    @Environment(AppModel.self) private var appModel
    @Environment(\.openURL) private var openURL
    @State private var isLoadingPass = false
    @State private var passItem: AddPassItem?
    @State private var errorMessage: String?

    var body: some View {
        ScrollView {
            VStack(spacing: 20) {
                if let member = appModel.member {
                    WalletStyleCard(member: member)
                    QRMemberCard(code: member.memberCode)

                    Button {
                        Task { await prepareApplePass(for: member) }
                    } label: {
                        HStack {
                            if isLoadingPass { ProgressView().tint(.white) }
                            Image(systemName: "wallet.pass.fill")
                            Text(isLoadingPass ? "A preparar a Wallet…" : "Adicionar ao Apple Wallet")
                        }
                    }
                    .buttonStyle(BrandButtonStyle())
                    .disabled(isLoadingPass || !canAddPass)

                    if appModel.walletAvailability?.apple != true {
                        Label("Ative a Apple Wallet com certificado próprio ou um provedor de emissão hospedada. Pode usar este cartão digital e o QR no balcão.", systemImage: "info.circle.fill")
                            .font(.system(size: 12))
                            .foregroundStyle(RootsTheme.muted)
                            .frame(maxWidth: .infinity, alignment: .leading)
                            .padding(14)
                            .background(RootsTheme.paper, in: RoundedRectangle(cornerRadius: 16))
                    }

                    Text("O QR identifica o seu cartão. Um funcionário valida cada compra depois de confirmar os cafés elegíveis.")
                        .font(.system(size: 11))
                        .foregroundStyle(RootsTheme.muted)
                        .lineSpacing(3)
                        .frame(maxWidth: .infinity, alignment: .leading)
                } else {
                    ProgressView("A abrir o cartão…")
                }
            }
            .padding(18)
            .frame(maxWidth: 520)
            .frame(maxWidth: .infinity)
        }
        .background(RootsTheme.cream.ignoresSafeArea())
        .navigationTitle("O meu cartão")
        .navigationBarTitleDisplayMode(.inline)
        .refreshable { await appModel.refreshMember() }
        .sheet(item: $passItem) { item in
            AppleWalletAddSheet(pass: item.pass) { passItem = nil }
                .presentationDetents([.medium, .large])
        }
        .alert("Apple Wallet", isPresented: Binding(
            get: { errorMessage != nil },
            set: { if !$0 { errorMessage = nil } }
        )) {
            Button("OK", role: .cancel) { errorMessage = nil }
        } message: {
            Text(errorMessage ?? "")
        }
    }

    private func prepareApplePass(for member: Member) async {
        isLoadingPass = true
        defer { isLoadingPass = false }
        do {
            if appModel.walletAvailability?.appleHosted == true {
                let url = try await appModel.api.hostedApplePassURL(memberID: member.id)
                openURL(url)
                return
            }
            let data = try await appModel.api.applePass(memberID: member.id)
            passItem = AddPassItem(pass: try PKPass(data: data))
        } catch {
            errorMessage = error.localizedDescription
        }
    }

    private var canAddPass: Bool {
        guard let availability = appModel.walletAvailability, availability.apple else { return false }
        return availability.appleHosted || PKAddPassesViewController.canAddPasses()
    }
}

private struct WalletStyleCard: View {
    let member: Member

    var body: some View {
        VStack(alignment: .leading, spacing: 16) {
            HStack {
                HStack(spacing: 7) {
                    RootsMark(size: 28)
                    Text("ROOTS · CAFÉ CLUB")
                        .font(.system(size: 10, weight: .heavy, design: .rounded))
                        .tracking(1.2)
                }
                Spacer()
                Image(systemName: "cup.and.saucer.fill")
                    .foregroundStyle(RootsTheme.peach)
            }
            Text("O seu ritual favorito.")
                .font(.system(size: 23, weight: .heavy, design: .rounded))
                .tracking(-0.5)
            Text("Um selo por café elegível")
                .font(.system(size: 12, weight: .medium))
                .foregroundStyle(.white.opacity(0.76))
            StampProgress(balance: member.progressBalance, goal: member.rewardStamps)
            HStack {
                Text(member.rewardIsReady ? "RECOMPENSA DISPONÍVEL" : "CAFÉS ATÉ AO PRÓXIMO GRÁTIS")
                    .font(.system(size: 9, weight: .heavy, design: .rounded))
                    .tracking(0.8)
                Spacer()
                Text("\(member.progressBalance) / \(member.rewardStamps)")
                    .font(.system(size: 14, weight: .heavy, design: .rounded))
                    .foregroundStyle(RootsTheme.peach)
                    .contentTransition(.numericText())
            }
            .padding(.top, 3)
        }
        .foregroundStyle(.white)
        .padding(20)
        .background(RootsTheme.cardGradient, in: RoundedRectangle(cornerRadius: 23, style: .continuous))
        .shadow(color: RootsTheme.plum.opacity(0.18), radius: 16, x: 0, y: 8)
        .accessibilityElement(children: .contain)
    }
}

private struct QRMemberCard: View {
    let code: String

    var body: some View {
        RootsCardSurface {
            HStack(spacing: 16) {
                if let image = QRCodeGenerator.makeImage(from: code) {
                    Image(uiImage: image)
                        .interpolation(.none)
                        .resizable()
                        .scaledToFit()
                        .frame(width: 108, height: 108)
                        .padding(8)
                        .background(.white, in: RoundedRectangle(cornerRadius: 12))
                        .accessibilityLabel("QR do seu cartão de fidelidade")
                }
                VStack(alignment: .leading, spacing: 7) {
                    Text("Mostre no balcão")
                        .font(.system(size: 16, weight: .heavy, design: .rounded))
                        .foregroundStyle(RootsTheme.plum)
                    Text("A equipe escaneia depois de confirmar a compra.")
                        .font(.system(size: 12))
                        .foregroundStyle(RootsTheme.muted)
                        .fixedSize(horizontal: false, vertical: true)
                    Label("Não adiciona selos sozinho", systemImage: "checkmark.shield.fill")
                        .font(.system(size: 10, weight: .semibold))
                        .foregroundStyle(RootsTheme.plumLight)
                }
            }
        }
    }
}

private enum QRCodeGenerator {
    static func makeImage(from value: String) -> UIImage? {
        let filter = CIFilter.qrCodeGenerator()
        filter.message = Data(value.utf8)
        filter.correctionLevel = "M"
        guard let output = filter.outputImage,
              let cgImage = CIContext().createCGImage(output, from: output.extent) else { return nil }
        return UIImage(cgImage: cgImage)
    }
}

private struct AddPassItem: Identifiable {
    let id = UUID()
    let pass: PKPass
}

private struct AppleWalletAddSheet: UIViewControllerRepresentable {
    let pass: PKPass
    let onFinish: () -> Void

    func makeCoordinator() -> Coordinator { Coordinator(onFinish: onFinish) }

    func makeUIViewController(context: Context) -> UIViewController {
        guard let controller = PKAddPassesViewController(pass: pass) else { return UIViewController() }
        controller.delegate = context.coordinator
        return controller
    }

    func updateUIViewController(_ controller: UIViewController, context: Context) {}

    final class Coordinator: NSObject, PKAddPassesViewControllerDelegate {
        let onFinish: () -> Void
        init(onFinish: @escaping () -> Void) { self.onFinish = onFinish }
        func addPassesViewControllerDidFinish(_ controller: PKAddPassesViewController) { onFinish() }
    }
}
