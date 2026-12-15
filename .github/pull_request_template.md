## O que mudou

<!-- Resumo objetivo da mudança e motivação. -->

## Critérios de aceitação

- [ ] Implementação real e integrada ao fluxo
- [ ] Testes proporcionais ao risco adicionados/atualizados
- [ ] Invariantes financeiros preservados (se aplicável: pagamentos = total, cotas = total, saldos somam zero)
- [ ] Autorização/RLS verificada (se aplicável)
- [ ] Sem segredos, dados pessoais ou chaves Pix em código/logs
- [ ] Acessibilidade verificada em mudanças de UI (teclado, contraste, axe)
- [ ] Documentação/ADRs atualizados quando necessário

## Quality gates

- [ ] `pnpm format:check`
- [ ] `pnpm lint`
- [ ] `pnpm typecheck`
- [ ] `pnpm test:coverage` (ou `pnpm test:unit`)
- [ ] `pnpm check:architecture`
- [ ] `pnpm check:unused`
- [ ] `pnpm build`
- [ ] `pnpm test:api` / `pnpm test:e2e:chromium` (quando aplicável)

## Riscos e limitações

<!-- O que ficou de fora, trade-offs e próximos passos. -->
