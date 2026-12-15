---
name: Rachô Pix
description: Pix static BR Code rules for Rachô — EMV TLV payload, CRC16, QR Code, Pix Copia e Cola, sharing, settlement confirmation and key handling. Use when changing Pix generation, QR rendering, settlement screens or Pix-related tests.
---

# Rachô Pix

O Pix do Rachô é **estático, gerado no cliente**, sem custódia e sem integração bancária. Consulte
o Manual de Padrões para Iniciação do Pix do Banco Central antes de alterar o payload e mantenha o
vetor de teste oficial em `src/domain/finance.spec.ts`.

## Regras

1. **Nunca custodiar dinheiro.** O Rachô não recebe, retém nem transfere valores; o pagamento
   acontece no app do banco, direto entre pagador e recebedor.
2. **Nunca simular confirmação bancária.** O acerto é registrado manualmente: pagador declara
   (`pending`), recebedor confirma (`confirmed`) ou contesta (`disputed`), pagador pode reverter um
   `confirmed` (`reversed`). Só `confirmed` altera saldo.
3. **Gerar QR não significa pagamento.** A UI deve dizer que o registro não envia dinheiro e que o
   saldo só muda após confirmação do recebedor.
4. **Chave Pix é efêmera.** Digitada na tela de acerto, usada em memória para montar o payload, não
   é salva no banco, não vai para a API, não entra em logs/telemetria e não persiste no grupo.
5. **Validar antes de gerar:** chave normalizada (`normalizePixKey`), nome (até 25) e cidade (até 15)
   sem acentos/símbolos, valor positivo em centavos quando cobrança. Sempre confirmar beneficiário e
   valor no app do banco (texto de aviso na UI).
6. **Não expor desnecessariamente:** não logar payload, não colocar chave em URL de página; ao
   compartilhar pelo WhatsApp, avisar que chave e valor ficarão visíveis no link.

## Implementação atual

- `src/domain/pix.ts`: `normalizePixKey` (UUID aleatório, e-mail, telefone internacional com `+`,
  CPF/CNPJ com dígitos verificadores), `pix(key, name, city, amount?)` monta TLV EMV:
  `00 02 01`, `26` com GUI `br.gov.bcb.pix` + chave, `52 04 0000`, `53 03 986`, `54` valor
  (`1234.56`), `58 02 BR`, `59` nome, `60` cidade, `62 07 05 03 ***`, `63 04` CRC16-CCITT
  (polinômio 0x1021, inicial 0xFFFF). Limite de valor: decimal ≤ 13 caracteres.
- `src/app/shared/utilities/qr.ts`: `qrDataUrl(text, width, margin)` — único ponto de import do pacote
  `qrcode` (CommonJS; interop namespace/default). Nunca chame `import('qrcode').toDataURL` direto.
- `src/app/features/settlements/settle.component.*`: sugestões (reservando pendências apenas na sugestão), valor
  parcial/total, geração do Pix/QR, copiar, compartilhar, declarar pagamento, confirmar, contestar,
  reverter. Textos de status em `status` dict.
- Testes: vetor do Manual BCB seção 2.6.3 (sem valor → `...63041D3D`), valor embutido
  (`540512.34` etc.), normalização de chaves, limites e `tests/flows.spec.ts` (Pix parcial só reduz
  dívida após confirmação, QR visível, payload copiável).

## Checklist de mudança

- [ ] Payload continua TLV/EMV com CRC16 válido e vetor do BCB intacto (ou atualizado com fonte).
- [ ] Nenhum dado de chave/payload em logs, API, storage ou mensagens de erro.
- [ ] Textos deixam claro: sem custódia, sem confirmação automática, conferir no banco.
- [ ] Geração de QR funciona no build de produção (helper `qrDataUrl`), não só em dev.
- [ ] Testes de domínio + E2E (`tests/flows.spec.ts`) verdes; `pnpm test:unit` e
      `pnpm test:e2e:chromium`.

Critérios de aceitação: payload determinístico e validado; nenhuma alteração de saldo fora de
`confirmed`; privacidade da chave preservada; documentação (`docs/FINANCIAL_ENGINE.md`,
`docs/SECURITY.md`) atualizada se o contrato mudar.
