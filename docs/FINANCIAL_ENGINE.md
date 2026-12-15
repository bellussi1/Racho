# Motor financeiro

O contrato está em `src/domain/index.ts`. Um cálculo depende apenas dos argumentos recebidos. Não há leitura de relógio, rede, armazenamento ou perfil.

## Unidades e limites

Use inteiros seguros em centavos no contrato JSON. Produtos, frações e acumulação do ledger usam BigInt. A função `integer` rejeita valores fracionários ou fora da faixa. As restrições adicionais da API prevalecem ao salvar.

`parseMoney` lê BRL com vírgula, pontos de milhar opcionais ou ponto decimal com até duas casas. A entrada 1.234 significa mil duzentos e trinta e quatro reais. Ao importar arquivos de outros países, valide o formato de origem antes de usar essa função.

`convert` recebe a taxa como string decimal positiva em unidades menores de destino por unidade menor de origem. Arredonda uma única vez para o inteiro mais próximo, com meio centavo para cima. A função não busca cotações. A integração deve conservar taxa, fonte, data, moeda e total original antes de aceitar moeda estrangeira.

`proportional(amount, numerator, denominator)` calcula `amount × numerator ÷ denominator` com BigInt e arredonda uma única vez para o inteiro mais próximo, com meio centavo para cima. É usado para um único valor derivado (ex.: taxa percentual da comanda, custo de carne em gramas nas calculadoras públicas), não para ratear entre pessoas — nesse caso use `split`. `numerator` e `amount` são inteiros não negativos e `denominator` é inteiro positivo.

## Divisão

`split` reserva primeiro as parcelas fixas, depois distribui o restante pelos pesos inteiros não negativos. A parte inteira de cada fração é garantida. Os centavos restantes vão para as maiores partes fracionárias, desempate por identificador em ordem lexicográfica. Isso torna o resultado independente da ordem recebida da API. Em divisões recorrentes, o mesmo identificador pode receber o centavo extra repetidamente.

- Partes iguais usam peso 1. Para isenção, use peso 0. Cotas, noites, renda em centavos e quantidades usam os próprios inteiros.
- Percentuais podem usar pontos-base, com 100% representados por 10.000. A tela que exige percentuais deve conferir essa soma, pois pesos relativos aceitam outras escalas.
- Valores exatos exigem que a soma dos fixos feche o total, sem pesos adicionais.
- `restaurant` rateia cada item antes de aplicar taxa e desconto em centavos proporcionalmente ao consumo agregado. As telas (modal de despesa e calculadoras públicas) calculam a taxa percentual como `proportional(subtotal, pontosBase, 10000)`, onde `10,00%` = `1000` pontos-base; o desconto é um valor em centavos. O servidor recalcula `restaurant` e recusa qualquer `shares` divergente.
- As calculadoras públicas (`/dividir-conta`, `/calculadora-de-churrasco`, `/dividir-aluguel`, `/dividir-gastos-casal`, `/dividir-gastos-republica`, `/dividir-viagem`) usam as mesmas primitivas (`split`, `proportional`, `restaurant`) e levam o resultado ao grupo como uma despesa paga pela primeira pessoa; `saveGroup` confere que a soma das parcelas é igual ao total antes de salvar.
- `installments` atribui centavos excedentes às primeiras parcelas. Registre as parcelas ou a compra inteira uma única vez. Para `dueDate`, use sempre a data de origem e o índice mensal iniciado em zero. O dia é limitado ao fim de cada mês, sem perder o dia original em março.

## Saldos e acertos

`ledger` deriva lançamentos da versão atual do grupo. As revisões históricas e o controle de concorrência pertencem ao servidor. IDs repetidos no mesmo conjunto são erro. Cada despesa precisa de pagamentos e consumos que fechem separadamente o valor integral e apontem a participantes do grupo.

O saldo é o total pago menos o consumo, mais acertos enviados e menos acertos recebidos. Só `confirmed` liquida dívida. Contestações, pendências, reversões e despesas anuladas ficam fora do cálculo. Para conferir uma origem, filtre os lançamentos por `source`. Uma pessoa que pagou R$ 24 e consumiu R$ 10 tem R$ 14 a receber. Após receber R$ 2 confirmados, o crédito cai para R$ 12.

`simplify` exige soma zero. Ordena devedores e credores por magnitude inicial e faz transferências até esgotar cada posição. Complexidade O(n log n), até n − 1 transferências para n posições não nulas. Não garante o mínimo global. Executar separadamente por grupo e moeda. Compensação entre grupos, perdão com dupla autorização e reembolso comercial separado não estão implementados.

## Pix

O payload estático usa TLV ASCII, moeda 986, país BR, txid livre `***` e CRC-16 com polinômio 0x1021 e início 0xFFFF. O teste sem valor reproduz o exemplo da seção 2.6 do [Manual do Banco Central](https://www.bcb.gov.br/content/estabilidadefinanceira/pix/Regulamento_Pix/II_ManualdePadroesparaIniciacaodoPix.pdf). Em cobranças, informe o valor positivo em centavos. A validação local de CPF, CNPJ numérico, e-mail, chave aleatória e telefone internacional não consulta o DICT nem comprova titularidade ou pagamento. Confirme beneficiário e valor no aplicativo do banco. Não registre chaves ou payloads em logs.

## Testes

Execute `npx vitest run src/domain` (ou `npm run test:unit` para toda a suíte unitária). A suíte do domínio inclui 3.000 divisões válidas, 2.000 conciliações e 1.500 divisões deliberadamente inválidas por execução, além de casos fixos de porcentagem, comanda, câmbio, parcelas, vencimentos, `proportional` e o vetor de teste do Pix do Banco Central. Ao ocorrer falha de propriedade, preserve seed e path do fast-check para reproduzi-la.

## Limites e pendências do motor

- O motor não faz arredondamento bancário (half-even), câmbio automático, compensação entre grupos, perdão de dívidas nem juros/multa.
- `simplify` é guloso (não mínimo global). Não há solver exato para grupos pequenos.
- Recorrências e parcelamentos não têm geração de ocorrências/UI nesta versão; apenas `installments` e `dueDate` no domínio.
- A moeda é implicitamente BRL no contrato atual (`Expense.total`, `Settlement.amount`); multi-moeda exige novos campos (moeda original, taxa, fonte, data) antes de usar `convert` em produção.
