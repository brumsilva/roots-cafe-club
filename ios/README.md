# Roots Café para iOS

App nativo SwiftUI para o programa Roots, ligado às rotas do backend Next.js que já existem na raiz deste projeto.

## Abrir e executar

1. Abra `RootsLoyalty/RootsLoyalty.xcodeproj` no Xcode.
2. Selecione o scheme `RootsLoyalty` e um simulador iPhone com iOS 17 ou posterior.
3. Inicie o backend Next.js na porta 3000 e execute o app no simulador.
4. Para um dispositivo físico, substitua `API_BASE_URL` na configuração de build por um endereço HTTPS acessível pelo iPhone.

O valor local padrão `http://localhost:3000` destina-se ao simulador. Antes de distribuir o app, defina `API_BASE_URL` da configuração Release com o domínio HTTPS de produção; sem isso, o build Release falha de propósito. O `Info.plist` permite rede local para desenvolvimento.

## O que está implementado

- Cadastro e login de cliente com nome, sobrenome, e-mail, telefone, senha e gênero opcional; cada conta recebe um cartão associado. Senhas são processadas somente no servidor.
- Consentimento opcional para lembretes de proximidade, enviado ao backend apenas durante a adesão. O app não pede acesso à localização.
- Home e navegação por abas com progresso, selos e a regra de 10 cafés elegíveis por um café padrão.
- QR do cartão para identificar o membro; mostrar o QR não concede selos.
- Cartão Apple Wallet usando o passe assinado pelo backend e a folha oficial de adição do PassKit.
- Acesso separado à área da equipe com abas de insights, atividade, scanner central, promoções e configurações. O scanner permite busca manual, compras de 1 a 20 cafés, resgate e ajustes auditáveis.
- Sessão da equipe mantida pelos cookies HTTP do backend; compras e resgates enviam uma chave de idempotência.

O app requer a mesma configuração de banco, sessão da equipe e assinatura Apple Wallet descrita no `README.md` principal. Google Wallet permanece no fluxo Android/Web; esta entrega é o cliente nativo iOS.
