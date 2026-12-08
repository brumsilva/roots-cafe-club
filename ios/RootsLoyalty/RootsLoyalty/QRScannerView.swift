import SwiftUI
import VisionKit
import AVFoundation

struct QRScannerSheet: View {
    let onScan: (String) -> Void
    @Environment(\.dismiss) private var dismiss
    @State private var scannerError: String?
    var body: some View {
        NavigationStack {
            Group {
                if DataScannerViewController.isSupported && DataScannerViewController.isAvailable {
                    DataScannerRepresentable(onScan: onScan, onError: { scannerError = $0 })
                        .clipShape(RoundedRectangle(cornerRadius: 20, style: .continuous))
                        .padding(16)
                        .overlay(alignment: .bottom) {
                            if let scannerError {
                                Label(scannerError, systemImage: "camera.fill")
                                    .font(.system(size: 12, weight: .medium))
                                    .padding(12)
                                    .background(.regularMaterial, in: RoundedRectangle(cornerRadius: 12))
                                    .padding(28)
                            }
                        }
                } else {
                    ContentUnavailableView(
                        "Scanner indisponível",
                        systemImage: "qrcode.viewfinder",
                        description: Text("Este dispositivo não disponibiliza a leitura de QR pela câmera. Digite o código do cartão no painel.")
                    )
                }
            }
            .navigationTitle("Ler cartão")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Fechar") { dismiss() }
                }
            }
            .background(RootsTheme.cream)
        }
    }
}

private struct DataScannerRepresentable: UIViewControllerRepresentable {
    let onScan: (String) -> Void
    let onError: (String) -> Void

    func makeCoordinator() -> Coordinator { Coordinator(onScan: onScan) }

    func makeUIViewController(context: Context) -> DataScannerViewController {
        let scanner = DataScannerViewController(
            recognizedDataTypes: [.barcode(symbologies: [.qr])],
            qualityLevel: .balanced,
            recognizesMultipleItems: false,
            isHighFrameRateTrackingEnabled: false,
            isPinchToZoomEnabled: true,
            isGuidanceEnabled: true,
            isHighlightingEnabled: true
        )
        scanner.delegate = context.coordinator
        let start = {
            do { try scanner.startScanning() }
            catch { onError("Não foi possível abrir a câmera. Verifique a permissão em Ajustes.") }
        }
        switch AVCaptureDevice.authorizationStatus(for: .video) {
        case .authorized: start()
        case .notDetermined:
            AVCaptureDevice.requestAccess(for: .video) { granted in
                DispatchQueue.main.async {
                    if granted { start() }
                    else { onError("Permita o acesso à câmera em Ajustes para escanear o cartão.") }
                }
            }
        default:
            onError("Permita o acesso à câmera em Ajustes para escanear o cartão.")
        }
        return scanner
    }

    func updateUIViewController(_ uiViewController: DataScannerViewController, context: Context) {}

    final class Coordinator: NSObject, DataScannerViewControllerDelegate {
        let onScan: (String) -> Void
        private var hasDelivered = false

        init(onScan: @escaping (String) -> Void) { self.onScan = onScan }

        func dataScanner(_ dataScanner: DataScannerViewController, didAdd addedItems: [RecognizedItem], allItems: [RecognizedItem]) {
            guard !hasDelivered,
                  let code = addedItems.compactMap({ item -> String? in
                      guard case .barcode(let barcode) = item else { return nil }
                      return barcode.payloadStringValue
                  }).first else { return }
            hasDelivered = true
            onScan(code)
            dataScanner.stopScanning()
        }
    }
}
