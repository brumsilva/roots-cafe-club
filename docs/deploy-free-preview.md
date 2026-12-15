# Prévia gratuita do Roots Café

## Arquitetura

Esta configuração é apenas para demo ou homologação com dados fictícios:

- **Render Free** executa o Next.js como serviço Node em Frankfurt. O filesystem é efêmero; o app não deve depender dele para guardar dados.
- **Supabase Free** fornece PostgreSQL na região de Frankfurt (`eu-central-1`). O app conecta via Supavisor, usando a URL do pooler de sessão, que é compatível com conexões IPv4.
- `render.yaml` prepara o serviço, gera `SESSION_SECRET` e pede os demais segredos no primeiro sync. O schema vem das migrações em `supabase/migrations`, aplicadas antes do deploy; a conta da equipe é criada no primeiro login da equipe.

As migrações habilitam Row Level Security em todas as tabelas `public` e retiram o acesso das chaves públicas do Supabase. O backend acessa o banco pelo usuário PostgreSQL guardado em `DATABASE_URL`; não adicione uma chave `service_role` ao app nem publique acesso direto à Data API.

## Configuração manual

1. Crie um projeto Supabase Free na região Frankfurt (`eu-central-1`) em uma organização que tenha espaço disponível. Use uma senha exclusiva para o banco.
2. Aplique o schema a partir da raiz do projeto: `npx supabase@3 login`, `npx supabase@3 link --project-ref <ref-do-projeto>` e `npm run db:push`.
3. No Supabase, abra **Connect** e copie a URI do **Session pooler** (porta 5432). Não use a URI direta IPv6 nem a URI de transaction pooler nessa configuração Render persistente. O campo vai em `DATABASE_URL` no Blueprint, sem o parâmetro `sslmode`.
4. Em **Database Settings > SSL**, baixe o certificado do Supabase e cole o conteúdo em `DATABASE_CA_CERT`. O Supabase usa uma autoridade certificadora própria; sem ele a conexão com `DATABASE_SSL=true` é recusada.
5. Crie o Web Service do Render pelo Blueprint deste repositório, escolha o plano `Free` e região Frankfurt. Informe `DATABASE_URL`, `DATABASE_CA_CERT`, `STAFF_EMAIL` e uma senha forte exclusiva quando solicitado; `SESSION_SECRET` é gerado automaticamente.
6. Espere o deploy e abra `/api/health`; ele só responde `ok` com as migrações aplicadas. Para criar a conta da equipe, abra `/staff/login` e entre com o endereço e a senha informados ao criar o serviço.
7. Se o botão de Wallet for testado, configure as credenciais do provedor hospedado no ambiente do Render e corrija antes o template Roots para a regra de 10 cafés. Para APNs em um runtime efêmero, use `APPLE_APNS_PRIVATE_KEY` no ambiente secreto em vez de depender de um arquivo local.
8. Configure `API_BASE_URL` do app iOS para o domínio público HTTPS gerado pelo Render. Use apenas contas e cartões de teste.

## Limites que afetam o piloto

- Render Free desliga o web service após 15 minutos sem tráfego; a próxima abertura pode demorar cerca de um minuto. O serviço tem limite mensal de horas e pode ser reiniciado. Render recomenda o plano grátis para testes e previews, não para produção.
- Supabase Free inclui 500 MB de banco e 5 GB de egress; projetos com pouca atividade por sete dias podem ser pausados. O plano não inclui backups automáticos.
- Login e cadastro têm limite de tentativas, mas o contato não é verificado e ainda não há fluxo de acesso/eliminação de conta. Não use dados reais de clientes nesta prévia.

## Sobre Vercel Hobby

Vercel Hobby é grátis, mas seus termos restringem o uso a projetos pessoais e não comerciais. Não hospede nele a operação da cafeteria. Além disso, funções usam `iad1` (Washington, DC) por padrão, embora a região possa ser configurada; uma implantação comercial precisa de um plano elegível. Para uma prévia pessoal, use o projeto de exemplo sem informação de clientes e configure a região Dublin (`dub1`) e o Supavisor de transaction pool antes de publicar.

## Próximo passo para produção

Antes de vincular clientes, escolha planos pagos com backups, disponibilidade contínua e região UE, faça uma restauração de teste, configure monitoramento, rotacione credenciais Wallet já compartilhadas durante o desenvolvimento e conclua a revisão de privacidade com a cafeteria e biblioteca.
