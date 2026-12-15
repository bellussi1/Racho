# Especificação de produto — Rachô

> **Modo atual (ADR 0007, 2026-12-15):** o app é 100% local e gratuito, sem login e sem API; os dados
> ficam no IndexedDB do navegador e o compartilhamento é por backup JSON. As seções sobre
> visitante/Google, convites, API/D1/Supabase e sincronização descrevem o backend legado
> (`server/`), preservado como histórico e não usado pelo frontend. Ver `docs/ACTIVE_CONTEXT.md` e
> `docs/OFFLINE_SYNC.md`.

## 1. Missão e princípios

Rachô existe para resolver o momento chato depois do rolê: **saber quem deve o quê e acertar as
contas sem constrangimento**. Princípio: _mais rolê, menos conta_.

Princípios de produto, em ordem de prioridade:

1. **Precisão financeira acima de tudo.** Nenhum centavo criado ou perdido; cálculos determinísticos.
2. **Confiança.** Toda alteração gera versão auditável; acerto só quita com confirmação de quem recebe.
3. **Baixa fricção.** Registrar uma despesa leva segundos; participar não exige instalar app nem
   criar conta.
4. **Transparência.** Saldos explicáveis a partir das despesas e acertos; dados exportáveis de graça.
5. **Autonomia local.** Funciona offline; nada de anúncios, limites artificiais ou pressão social.

Não é objetivo do Rachô: custódia de dinheiro, carteira digital, cobrança bancária automática,
ranking público de devedores, pontuação de confiabilidade ou rede social.

## 2. Público e contextos

- Amigos dividindo bar, delivery, viagem, festa e churrasco.
- Casais e famílias com contas compartilhadas (aluguel, mercado, assinaturas).
- Repúblicas e moradias com despesas recorrentes.
- Pessoas que vêm de planilhas ou de outro app (ex.: Splitwise) e querem migrar sem perder dados.

Idioma principal pt-BR; moeda principal BRL (valores em centavos). Mercado inicial: Brasil.

## 3. Modelo conceitual

- **Usuário (conta/sessão):** identidade autenticada. Pode ser visitante (sessão anônima) ou ter conta Google (OAuth direto); não há login/senha próprio.
- **Participante financeiro:** pessoa dentro de um grupo; pode existir sem conta (`userId` ausente).
- **Grupo:** espaço financeiro isolado com participantes, despesas, acertos, orçamento e histórico.
- **Despesa:** título, valor total, data/hora, categoria, pagamentos (`paid`) e consumo (`shares`),
  opcionalmente pesos, itens e ajustes. Anulada quando `voided`.
- **Acerto:** transferência declarada entre dois participantes com estado `pending`, `confirmed`,
  `disputed` ou `reversed`. Só `confirmed` altera saldo.
- **Reivindicação de vaga:** convite individual de uso único e expirado que vincula uma sessão a um
  participante sem conta. Impede reivindicar vaga já ocupada.

Regras de saldo: `saldo = pago − consumo + acertos enviados − acertos recebidos`. A soma dos saldos
de um grupo é sempre zero (ver `docs/FINANCIAL_ENGINE.md`).

## 4. Jornadas principais

### 4.1 Entrar e criar grupo

1. Landing → “Começar grátis” → modal com opções “Continuar com Google” (quando configurado) e “Continuar como convidado”.
2. Criar grupo: nome, tipo, outros participantes (texto separado por vírgula), orçamento e descrição opcionais.
3. Grupo aparece em Início/Grupos com saldo consolidado.

### 4.2 Registrar despesa

1. Botão “+ Nova despesa” (ou atalho `n` no desktop).
2. Campos essenciais: valor, descrição, quem pagou, como dividir. Detalhes (categoria, data/hora,
   observações) ficam em “Data e detalhes”.
3. Opções de pagamento: uma pessoa, “Várias pessoas” (valores por pagador) ou “Cada um pagou sua parte”.
4. Opções de divisão: Igualmente, Valores exatos, Porcentagem, Pesos/cotas, Por item (comanda).
5. Prévia em tempo real dos valores por pessoa. Salvar cria/atualiza a despesa e gera nova versão.
6. Se já existir despesa ativa com mesmo título, total e dia, pede confirmação (“Salvar mesmo assim”).

### 4.3 Convidar sem cadastro

1. Dono abre “Convidar” e escolhe um participante sem conta.
2. Sistema gera link individual (`/#convite=<token>`), QR Code e texto para WhatsApp.
3. Quem abre entra como convidado (se necessário), aceita o convite e assume a vaga; o grupo passa a
   aparecer no dispositivo com histórico completo.
4. Novo convite para a mesma vaga invalida o anterior; convites expiram em 7 dias; dono pode revogar todos.

### 4.4 Acertar contas

1. “Acertar contas” sugere transferências a partir dos saldos, reservando valores de acertos pendentes
   apenas na sugestão (sem alterar saldo).
2. Pagador escolhe valor parcial ou total, pode gerar Pix Copia e Cola/QR (chave e cidade digitadas
   localmente, não salvas) e compartilhar lembrete pelo WhatsApp.
3. Pagador registra o acerto (`pending`). Recebedor confirma ou contesta; pagador pode reverter um
   `confirmed`. Só `confirmed` liquida dívida. Confirmações dos dois lados não duplicam liquidação
   porque o estado é único no registro.

### 4.5 Offline e conflitos

- Alterações vão para o cache Dexie e para uma fila persistente com `operationId` (UUID).
- Ao voltar online/focar, a fila é enviada em ordem. Servidor valida versão; repetição idempotente
  devolve a revisão original.
- Em 409, o cliente busca a versão atual e faz merge por registro. Se o mesmo registro mudou nas duas
  pontas, mostra erro e oferece “Descartar alterações locais do grupo” — nunca sobrescreve em silêncio.

### 4.6 Páginas públicas e calculadoras

Rotas indexáveis e pré-renderizadas, todas funcionais sem cadastro, com CTA que leva o cálculo para
o app e cria um grupo real (via `HandoffService` + modal de criação):

| Rota                                | Ferramenta                   | Regra                                                                           |
| ----------------------------------- | ---------------------------- | ------------------------------------------------------------------------------- |
| `/`                                 | Landing + calculadora rápida | Divisão igualitária e proposta de grupo.                                        |
| `/dividir-conta`                    | Divisão igualitária          | `split` com pesos 1; explica sobra de centavos.                                 |
| `/dividir-conta-restaurante`        | Comanda por consumo          | Itens por pessoa, taxa % (padrão 10%), desconto, rateio proporcional.           |
| `/dividir-conta-por-item`           | Rateio por item              | Mesma calculadora com copy/valores padrão diferentes.                           |
| `/calculadora-de-churrasco`         | Churrasco                    | Pessoas, g/pessoa, R$/kg, bebida/pessoa, extras; lista de compras.              |
| `/dividir-aluguel`                  | Contas da casa               | Igual ou proporcional à renda; contas editáveis.                                |
| `/dividir-gastos-casal`             | Casal                        | Igual ou proporcional à renda.                                                  |
| `/dividir-gastos-republica`         | República                    | Igual (padrão) ou renda; 3 moradores inicial.                                   |
| `/dividir-viagem`                   | Viagem                       | Hospedagem, transporte, alimentação/pessoa/dia, passeios; por pessoa e por dia. |
| `/alternativa-splitwise`            | Conteúdo comparativo         | Comparação honesta, sem afirmações não verificadas.                             |
| `/ajuda`, `/privacidade`, `/termos` | Conteúdo                     | Guia de uso, rascunhos legais.                                                  |

O grupo criado a partir de calculadora registra uma despesa paga pela primeira pessoa (“Você”) com
as parcelas calculadas; o usuário revisa nomes/valores antes de salvar.

## 5. Requisitos funcionais e estado

O estado detalhado por requisito (OK/PARCIAL/BLOQUEADO) está em `docs/IMPLEMENTATION_STATUS.md`.
Resumo do escopo desta versão:

- **Implementado:** autenticação visitante + Google OAuth direto (vínculo preserva grupos), grupos, convites,
  despesas e rateios, comanda manual, saldos, acertos Pix/WhatsApp, histórico, offline/sync,
  relatórios por grupo, importação CSV, exportação CSV/JSON/PDF, PWA, calculadoras e páginas SEO.
- **Não implementado nesta versão:** login por magic link/e-mail,
  OCR/foto/NFC-e, recorrências e parcelamento na interface, multi-moeda na UI, notificações push,
  anexos, busca avançada, recursos sociais, monetização, apps nativos publicados e API pública.

## 6. Identidade e tom de voz

- Brasileiro, natural, direto e leve, sem emoji e sem culpa. Exemplos: “Amizade em dia, contas
  também.”, “Mais um rolê, menos uma pendência.”, “Seu grupo está quites.”
- Nunca constranger devedores: sem ranking público, sem exposição de inadimplência, sem cobrança
  automática. Lembretes pelo WhatsApp são abertos manualmente pelo usuário.
- Valores sempre formatados em BRL (`R$ 1.234,56`), com sinais e rótulos textuais (“Deve”, “Recebe”,
  “Em dia”), não só cor.

## 7. Métricas de sucesso propostas (não instrumentadas)

- Tempo para registrar uma despesa simples: meta de 5–10 s.
- Proporção de grupos com pelo menos 2 participantes ativos e 1 despesa.
- Proporção de acertos sugeridos concluídos (confirmados) vs pendentes.
- Retenção de grupos ativos por mês e uso de calculadoras → criação de grupo.
- Não há telemetria implementada; qualquer medição futura deve respeitar privacidade e LGPD.
