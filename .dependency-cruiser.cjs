/** Regras de fronteira arquitetural do Rachô (dependency-cruiser). */
module.exports = {
  forbidden: [
    {
      name: 'no-circular',
      comment: 'Dependências circulares escondem acoplamento e quebram tree-shaking/testes.',
      severity: 'error',
      from: {},
      to: { circular: true },
    },
    {
      name: 'domain-pure',
      comment: 'O domínio financeiro não pode depender de Angular, infraestrutura, servidor ou UI.',
      severity: 'error',
      from: { path: '^src/domain/' },
      to: {
        path: '^src/app/|^server/|^node_modules/(@angular|dexie|rxjs|zod|@electric-sql)',
      },
    },
    {
      name: 'app-not-server',
      comment: 'O frontend não pode importar código do servidor/API local.',
      severity: 'error',
      from: { path: '^src/' },
      to: { path: '^server/' },
    },
    {
      name: 'server-not-app-ui',
      comment: 'O servidor só pode reutilizar domínio/modelo puro, nunca componentes Angular.',
      severity: 'error',
      from: { path: '^server/' },
      to: { path: '^src/app/|^src/main' },
    },
    {
      name: 'no-test-imports-in-prod',
      comment: 'Código de produção não importa specs/testes.',
      severity: 'error',
      from: { path: '^src/', pathNot: '\\.spec\\.ts$' },
      to: { path: '\\.spec\\.ts$' },
    },
    {
      name: 'no-orphans',
      comment: 'Arquivos sem uso são código morto (entradas da aplicação são exceções).',
      severity: 'error',
      from: {
        orphan: true,
        pathNot: [
          '^src/main\\.ts$',
          '^src/main\\.server\\.ts$',
          '^server/index\\.ts$',
          '^server/seed\\.ts$',
          '^src/environments/supabase\\.generated\\.ts$',
        ],
      },
      to: {},
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    exclude: { path: ['node_modules', 'dist', '\\.spec\\.ts$', '^server/api\\.test\\.ts$'] },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: 'tsconfig.app.json' },
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['import', 'require', 'node', 'default'],
    },
    reporterOptions: {
      text: { highlightFocused: true },
    },
  },
};
