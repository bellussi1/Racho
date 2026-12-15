# Segurança do ambiente local

## Fronteira de confiança

Esta API serve para desenvolvimento e testes em máquina confiável. O processo Node usa [PGlite](https://pglite.dev/docs/api) embutido, um processo por diretório `.racho-data`. Não exponha a porta 8787 à internet. O servidor escuta apenas em 127.0.0.1. O navegador acessa a API por proxy de mesma origem. O modo opcional `RACHO_NATIVE=1` também permite CORS para `https://localhost` e `capacitor://localhost`. CORS não autentica clientes.

A inicialização aplica a migração versionada numa transação e registra sua versão. Identidade, sessão e consumo de convite de uso único exigem acesso privilegiado no processo. Para as operações de grupo, a mesma transação assume o papel sem BYPASSRLS `racho_member`, configura o ator validado e, apenas no ingresso, autoriza o grupo do convite consumido. [Políticas PostgreSQL](https://www.postgresql.org/docs/current/ddl-rowsecurity.html) filtram grupos, histórico e convites. Não forneça SQL arbitrário ou acesso direto a esse papel. Só a API valida o conteúdo e a autoria das mudanças dentro do JSONB.

O servidor limita a 600 requisições/minuto e 24 tentativas de conta ou login por minuto por processo, em janela fixa. É uma proteção local. Um serviço público precisa de limitação por origem e por conta, recuperação, monitoramento e proteção contra abuso.

## Identidade e dinheiro

- Login local sem verificação de e-mail. Senha de 12 a 128 caracteres com scrypt, N 131072, r 8, p 1 e salt individual aleatório. Conversão de anônimo preserva o ID e troca a sessão. Sessões bearer de 256 bits expiram em 30 dias. O banco guarda somente o digest SHA-256 do token. Não há recuperação de conta anônima após perda do token.
- O dono cria os participantes. Um link permite assumir exatamente uma vaga sem titular, expira em sete dias e dá acesso ao histórico integral do grupo. Novo link para a mesma vaga invalida o anterior. DELETE na rota de convites revoga os pendentes. Não há remoção de membros já vinculados. Envie convites apenas ao destinatário.
- Qualquer membro lança despesas. Edição ou anulação exige o autor ou o dono. Um participante vinculado representa a si próprio nos acertos. O dono representa participantes sem conta, inclusive os dois lados se ambos não estiverem vinculados. O pagador declara, o recebedor confirma ou contesta, o pagador pode reverter uma confirmação. Somente confirmações alteram os saldos. Um acerto registra o relato dos usuários e pode superar a dívida. Não há confirmação bancária.
- PUT recebe a versão base, um UUID de operação e o grupo. A transação confere a versão e grava o estado junto de uma revisão integral. Repetir a mesma operação e corpo retorna a revisão original. Divergência produz 409. O papel da API não pode alterar revisões. Acesso administrativo ao arquivo continua capaz de modificar dados.
- Limites técnicos por requisição de escrita incluem 2 MB, 500 pessoas e até 10 mil despesas e 10 mil acertos. A soma bruta é limitada ao intervalo seguro de inteiros. As revisões integrais têm custo crescente. Não há paginação nem compactação.

## Testes, backup e privacidade

Execute `npx tsx --test server/api.test.ts` com Node 24.13 ou compatível. Os testes usam bancos descartáveis. O seed opcional exige servidor ativo e variáveis DEMO_LOGIN e DEMO_PASSWORD para uma conta nova, seguido de `npx tsx server/seed.ts`. Limpe as variáveis depois. Não use senhas reais.

Para backup local, pare a API, copie todo o diretório de dados para armazenamento criptografado e mantenha a versão do projeto e o lockfile. Restaure inicialmente em uma cópia isolada, com a API parada e sem substituir a única cópia existente. Verifique grupos e revisões antes de trocar de instância. Um backup contém sessões e dados pessoais. O procedimento de recuperação de desastre não foi ensaiado.

O banco, o cache do navegador e a sessão local não têm criptografia própria no dispositivo. XSS e acesso ao perfil do navegador podem comprometê-los. Antes de lançamento público, revisar armazenamento de sessão, CSP, HTTPS, restrição de origens, retenção e exclusão de históricos e backups, revogação, segregação de ambientes, restauração, anexos privados e proteção de chaves Pix. Evitar dados financeiros em telemetria.

Para o Brasil, mapear finalidades, bases legais e fornecedores, minimizar coleta, documentar prazos, atender direitos de titulares, planejar resposta a incidentes e revisar transferências internacionais com especialista. Ver [LGPD, especialmente arts. 6, 7, 18, 33, 46 e 48](https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709.htm). Não há garantia de conformidade.
