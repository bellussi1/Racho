import type { Faq } from '../../core/seo/seo';

export interface ContentSection {
  heading: string;
  paragraphs?: string[];
  bullets?: string[];
}
export interface ContentDoc {
  path: string;
  title: string;
  description: string;
  h1: string;
  lead: string;
  updated?: string;
  sections: ContentSection[];
  faq?: Faq[];
  cta?: { title: string; text: string };
}

const PRIVACY_FAQ: Faq[] = [
  {
    q: 'O Rachô vende meus dados?',
    a: 'Não. O Rachô não tem anúncios, não usa rastreadores de terceiros e não comercializa dados pessoais ou financeiros.',
  },
  {
    q: 'A chave Pix que eu digito fica salva?',
    a: 'Não. A chave é usada apenas no seu navegador para montar o código Pix Copia e Cola e o QR Code. Ela não sai do seu dispositivo nem é gravada no histórico.',
  },
];

export const DOCS: Record<string, ContentDoc> = {
  privacidade: {
    path: '/privacidade',
    title: 'Política de privacidade (rascunho) | Rachô',
    description:
      'Entenda quais dados o Rachô usa, onde ficam armazenados, o que não é coletado e como exercer seus direitos de privacidade.',
    h1: 'Privacidade no Rachô',
    lead: 'O Rachô foi desenhado para coletar o mínimo: o necessário para você dividir contas com a sua turma e nada além disso.',
    updated: 'Rascunho técnico · revisar com profissional antes do lançamento público',
    sections: [
      {
        heading: 'Quais dados o Rachô usa',
        bullets: [
          'Nome do perfil local, que você pode alterar em Perfil.',
          'Dados dos grupos: nomes dos participantes, despesas, divisões, acertos, descrições e histórico de versões.',
          'No seu navegador: perfil local, grupos e histórico (IndexedDB), além de tema e favoritos (localStorage).',
          'Chave Pix e cidade do recebedor, quando você gera um código Pix: usadas somente na memória do seu navegador e não são salvas.',
        ],
      },
      {
        heading: 'Onde os dados ficam',
        paragraphs: [
          'Todos os dados ficam somente no armazenamento local do seu navegador (IndexedDB e localStorage), no aparelho e no perfil de navegador que você está usando. O Rachô não envia grupos, despesas ou perfil para servidores.',
          'Por isso, cada navegador tem seus próprios dados. Para levar um grupo para outro aparelho ou compartilhar com alguém, exporte um backup JSON e importe no outro navegador. Em Perfil, “Apagar dados deste dispositivo” remove tudo o que foi salvo localmente.',
        ],
      },
      {
        heading: 'O que o Rachô não faz',
        bullets: [
          'Não exibe anúncios e não usa rastreadores de terceiros, pixels ou analytics de marketing.',
          'Não envia dados de grupos ou despesas para serviços de inteligência artificial nesta versão.',
          'Não movimenta dinheiro, não acessa sua conta bancária e não consulta o DICT do Pix.',
          'Não registra chaves Pix, payloads ou dados financeiros completos em logs de aplicação.',
        ],
      },
      {
        heading: 'Compartilhamento',
        paragraphs: [
          'Seus dados não são enviados automaticamente para lugar nenhum. Eles só saem do dispositivo quando você exporta um arquivo (CSV, JSON ou PDF) e decide compartilhá-lo, ou quando copia um código Pix para pagar. Nada é enviado sem a sua ação.',
        ],
      },
      {
        heading: 'Seus direitos (LGPD)',
        bullets: [
          'Acesso e portabilidade: exporte os dados do grupo em CSV, JSON ou PDF pela própria interface; o perfil permite baixar um JSON com todos os seus grupos.',
          'Correção: despesas, grupos e acertos podem ser editados; toda alteração gera uma nova versão no histórico do grupo.',
          'Exclusão: em Perfil, “Apagar dados deste dispositivo” remove todos os grupos, o histórico e o perfil local. Exporte um backup antes se quiser guardar uma cópia.',
          'Informação: esta página descreve as finalidades e o tratamento de dados de forma resumida.',
        ],
      },
      {
        heading: 'Segurança',
        paragraphs: [
          'Como não há conta nem servidor, não há token de sessão nem banco remoto. Ainda assim, os dados locais não têm criptografia própria e podem ser acessados por quem usar o mesmo perfil do navegador ou em caso de XSS. Mantenha o dispositivo protegido e exporte backups quando precisar guardar uma cópia.',
        ],
      },
      {
        heading: 'Mudanças e contato',
        paragraphs: [
          'Este documento é um rascunho técnico alinhado ao que o aplicativo realmente faz hoje. Antes de um lançamento público, ele deve ser revisado por profissional de privacidade, com definição de canal de contato, prazos de retenção, política de incidentes e contratos com fornecedores.',
        ],
      },
    ],
    faq: PRIVACY_FAQ,
  },

  termos: {
    path: '/termos',
    title: 'Termos de uso (rascunho) | Rachô',
    description:
      'Termos de uso do Rachô: o que o aplicativo faz, o que ele não faz, responsabilidades dos participantes e limitações do serviço.',
    h1: 'Termos de uso do Rachô',
    lead: 'O Rachô ajuda combinados financeiros a ficarem claros. Ele não movimenta dinheiro e não substitui comprovantes, contratos ou acordos entre as pessoas.',
    updated: 'Rascunho técnico · revisar com profissional antes do lançamento público',
    sections: [
      {
        heading: '1. O que é o Rachô',
        paragraphs: [
          'O Rachô é um aplicativo para registrar despesas compartilhadas, calcular quanto cada pessoa pagou e consumiu, sugerir acertos e gerar códigos Pix para pagamento direto entre os participantes. Ao usar o aplicativo, você concorda com estes termos.',
        ],
      },
      {
        heading: '2. O Rachô não movimenta dinheiro',
        bullets: [
          'O Rachô não é instituição de pagamento, banco ou carteira digital e não custodia valores.',
          'O código Pix é gerado no seu dispositivo com os dados que você informa. Confira o nome do recebedor e o valor no aplicativo do seu banco antes de pagar.',
          'O aplicativo não consulta o DICT, não confirma titularidade de chaves Pix e não detecta pagamentos automaticamente.',
          'Um acerto só altera os saldos do grupo depois que o recebedor confirma o recebimento dentro do aplicativo. A confirmação é manual e representa o relato das pessoas envolvidas.',
        ],
      },
      {
        heading: '3. Seus dados e seus grupos',
        bullets: [
          'O Rachô funciona sem login e guarda tudo no armazenamento local do navegador que você está usando.',
          'Você é responsável por manter o dispositivo e o navegador em segurança e por exportar backups quando quiser conservar uma cópia.',
          'Limpar os dados do navegador ou usar “Apagar dados deste dispositivo” remove os grupos e o histórico local de forma permanente.',
          'Você é responsável pelo conteúdo que registra, como descrições, observações e nomes de participantes.',
        ],
      },
      {
        heading: '4. Uso adequado',
        paragraphs: [
          'Não use o Rachô para atividades ilícitas, para assediar ou constranger pessoas ou para armazenar conteúdo que viole direitos de terceiros. O aplicativo não possui rankings públicos de devedores, pontuação de confiabilidade nem exposição pública de inadimplência — e não deve ser usado para isso.',
        ],
      },
      {
        heading: '5. Disponibilidade e limitações',
        paragraphs: [
          'O Rachô é fornecido como está nesta versão. O cálculo financeiro é determinístico e testado, mas erros de uso ou dados informados incorretamente podem ocorrer. Cada navegador mantém seus próprios dados; para compartilhar um grupo, exporte e importe um backup JSON. O aplicativo não substitui a conferência dos valores antes de pagar.',
          'Funcionalidades descritas como planejadas ou em preparação não fazem parte destes termos até serem disponibilizadas.',
        ],
      },
      {
        heading: '6. Seus dados',
        paragraphs: [
          'Você pode exportar seus dados a qualquer momento em CSV, JSON ou PDF e apagar todos os dados locais em Perfil. O tratamento de dados pessoais é descrito na página de privacidade.',
        ],
      },
      {
        heading: '7. Alterações',
        paragraphs: [
          'Estes termos são um rascunho técnico e podem mudar antes do lançamento público. Alterações relevantes serão informadas no aplicativo.',
        ],
      },
    ],
  },

  ajuda: {
    path: '/ajuda',
    title: 'Ajuda — como usar o Rachô | Rachô',
    description:
      'Guia rápido do Rachô: criar grupo sem login, registrar despesas, dividir por item, acertar por Pix, usar offline, exportar backup JSON e importar dados do Splitwise.',
    h1: 'Como usar o Rachô',
    lead: 'Tudo o que você precisa para sair do “depois a gente vê” para uma conta resolvida em poucos toques.',
    sections: [
      {
        heading: '1. Abra o app sem login',
        paragraphs: [
          'Clique em “Começar grátis” e o Rachô já abre o app neste navegador, sem cadastro, sem senha e sem Google. Seus grupos ficam salvos somente aqui, no armazenamento local do navegador (IndexedDB). Em Perfil você pode alterar o nome exibido.',
        ],
      },
      {
        heading: '2. Crie um grupo e adicione a turma',
        paragraphs: [
          'Em “Novo grupo”, dê um nome, escolha o tipo (Viagem, Restaurante, Churrasco, Casa, Casal etc.) e digite os nomes das outras pessoas separados por vírgula. Não há convites nem login: para compartilhar um grupo com outra pessoa, exporte o grupo em JSON e envie o arquivo; ela importa em Perfil → Importar backup JSON.',
        ],
      },
      {
        heading: '3. Registre despesas em segundos',
        paragraphs: [
          'Toque no botão central “+”. Informe o valor, a descrição e quem pagou. Por padrão a divisão é igualitária entre todos. Abra “Como dividir?” para escolher valores exatos, porcentagem, pesos ou comanda por item, e “Data e detalhes” para categoria, data, hora e observações.',
          'O Rachô avisa quando já existe uma despesa com o mesmo nome, valor e dia, e pede confirmação antes de salvar uma possível duplicata.',
        ],
      },
      {
        heading: '4. Veja quem deve para quem',
        paragraphs: [
          'Na página do grupo, “Saldos” mostra quanto cada pessoa pagou e consumiu, e “Acertos sugeridos” transforma os saldos no menor número prático de transferências. O cálculo sempre fecha em zero: nenhum centavo some ou aparece do nada.',
        ],
      },
      {
        heading: '5. Acerte por Pix',
        paragraphs: [
          'Em “Acertar contas”, escolha a transferência sugerida, ajuste o valor se quiser fazer um pagamento parcial e gere o Pix Copia e Cola ou o QR Code. A chave Pix não é salva pelo Rachô. Depois de pagar, quem pagou registra o acerto; o saldo só muda quando quem recebeu confirma. Se algo estiver errado, o recebedor pode contestar e o pagador pode reverter uma confirmação.',
        ],
      },
      {
        heading: '6. Use sem internet',
        paragraphs: [
          'O Rachô guarda os grupos no próprio navegador. Cada despesa ou acerto é salvo imediatamente no IndexedDB, sem depender de conexão. O app também pode ser instalado como PWA para abrir offline. Como os dados ficam só neste navegador, limpar os dados do navegador os apaga; use “Exportar backup JSON” em Perfil para guardar uma cópia.',
        ],
      },
      {
        heading: '7. Importe do Splitwise e exporte seus dados',
        paragraphs: [
          'Em “Importar e exportar”, você pode enviar um CSV exportado do Splitwise (ou um CSV com colunas de data, descrição, valor e pagador), conferir a prévia linha a linha, ver duplicatas e importar apenas o que fizer sentido. A mesma tela exporta o grupo em CSV, JSON e uma versão para impressão em PDF. Em Perfil, “Exportar backup JSON” baixa todos os grupos e “Importar backup JSON” restaura um backup de outro aparelho.',
        ],
      },
    ],
    faq: [
      {
        q: 'Perdi os dados do navegador. E agora?',
        a: 'Os grupos ficam somente no armazenamento deste navegador. Se você limpou os dados do site, trocou de aparelho ou usou outro navegador, não há recuperação automática: importe o último backup JSON exportado em Perfil. Por isso, exporte um backup de vez em quando.',
      },
      {
        q: 'Como funciona o histórico do grupo?',
        a: 'Cada alteração salva uma nova versão do grupo no armazenamento local, com autor e data. O histórico fica disponível em “Histórico” na página do grupo enquanto os dados do navegador existirem.',
      },
      {
        q: 'Por que meu acerto ainda não mudou o saldo?',
        a: 'Porque um acerto registrado fica como “A confirmar” até que a pessoa que recebeu confirme o recebimento. Só a confirmação altera os saldos.',
      },
      {
        q: 'Funciona no celular sem instalar nada?',
        a: 'Sim. O Rachô é uma aplicação web que funciona no navegador do celular e do computador, pode ser instalada como PWA e está sendo preparada para empacotamento nativo com Capacitor. Os aplicativos para lojas ainda não foram publicados.',
      },
    ],
  },

  'alternativa-splitwise': {
    path: '/alternativa-splitwise',
    title: 'Alternativa ao Splitwise para dividir contas no Brasil | Rachô',
    description:
      'Conheça o Rachô, um app brasileiro para dividir despesas com Pix, sem login, modo restaurante por item, dados salvos no navegador, uso offline e backup JSON.',
    h1: 'Um jeito brasileiro de dividir contas',
    lead: 'O Splitwise é uma das ferramentas mais conhecidas do mundo para dividir despesas. O Rachô nasceu da mesma necessidade — saber quem deve para quem sem discussão — mas com escolhas de produto pensadas para o Brasil.',
    sections: [
      {
        heading: 'O que os dois resolvem',
        paragraphs: [
          'Os dois aplicativos permitem criar grupos, registrar despesas, calcular saldos e sugerir transferências para zerar as contas. Se você só precisa registrar “paguei R$ 80 de pizza, dividam entre três”, qualquer um resolve. A diferença está no que vem depois.',
        ],
      },
      {
        heading: 'Onde o Rachô se diferencia',
        bullets: [
          'Sem login nem cadastro: o app abre direto no navegador e salva os grupos localmente. Para compartilhar com a turma, exporte e importe um backup JSON.',
          'Pix sem intermediário: o Rachô gera Pix Copia e Cola e QR Code no próprio dispositivo, sem custódia e sem simular confirmação bancária. Você paga no app do banco e quem recebe confirma.',
          'Modo restaurante por item: cada pessoa marca o que consumiu; taxa de serviço e desconto entram na proporção do consumo.',
          'Offline de verdade: os grupos e o histórico ficam salvos no dispositivo (IndexedDB) e as alterações são gravadas na hora, sem depender de internet.',
          'Centavos exatos: todo cálculo usa inteiros em centavos; a sobra é distribuída de forma determinística e a soma dos saldos sempre fecha em zero.',
          'Histórico de versões local: cada alteração no grupo gera uma versão com autor e data, guardada no navegador.',
          'Dados seus: importação de CSV do Splitwise, exportação em CSV, JSON e PDF, e backup JSON dos seus grupos — sem paywall na exportação básica.',
          'Sem anúncios e sem limite artificial de despesas nesta versão.',
        ],
      },
      {
        heading: 'O que o Rachô ainda não tem',
        paragraphs: [
          'Transparência também faz parte da comparação. Nesta versão, o Rachô ainda não oferece:',
        ],
        bullets: [
          'Contas e sincronização automática entre aparelhos: os dados ficam somente neste navegador e são levados a outro aparelho por backup JSON.',
          'Leitura automática de recibos por OCR ou QR Code de NFC-e - o modo restaurante é manual, por item.',
          'Notificações push e lembretes automáticos.',
          'Aplicativos publicados na App Store e no Google Play — o empacotamento com Capacitor está preparado, mas não publicado.',
          'Recursos avançados como recorrências automáticas, múltiplas moedas e planos pagos.',
        ],
      },
      {
        heading: 'Para quem o Rachô faz sentido',
        bullets: [
          'Grupos de amigos que acertam tudo por Pix e odeiam cobrar no privado.',
          'Viagens e churrascos em que algumas pessoas não têm conta ou não querem instalar mais um app.',
          'Casais, repúblicas e famílias que querem ver o mês inteiro e o histórico de mudanças.',
          'Quem está saindo de outro aplicativo e não quer perder o histórico: importe o CSV e continue daqui.',
        ],
      },
      {
        heading: 'Sobre informações de concorrentes',
        paragraphs: [
          'Não publicamos tabelas de preço, limites ou funcionalidades de outros aplicativos porque essas informações mudam com frequência e devem ser conferidas direto nas fontes oficiais. Aqui descrevemos apenas o que o Rachô faz hoje, verificável no próprio aplicativo e no código do projeto.',
        ],
      },
    ],
    faq: [
      {
        q: 'Consigo importar minhas despesas do Splitwise?',
        a: 'Sim. Exporte o CSV do grupo no Splitwise e importe em “Importar e exportar” no grupo do Rachô. A tela mostra a prévia, aponta linhas rejeitadas e detecta possíveis duplicatas antes de salvar.',
      },
      {
        q: 'O Rachô é gratuito?',
        a: 'Nesta versão, todas as funcionalidades implementadas estão disponíveis sem cobrança, sem anúncios e sem limite de despesas. Planos opcionais para o futuro estão previstos na arquitetura, mas nenhuma cobrança está ativa.',
      },
      {
        q: 'Preciso instalar o aplicativo?',
        a: 'Não. Basta abrir o link no navegador. Também é possível instalar como PWA no celular ou no computador.',
      },
    ],
    cta: {
      title: 'Teste o Rachô com o seu próximo rolê',
      text: 'Crie um grupo em menos de um minuto, sem cadastro obrigatório, e veja os saldos se resolverem sozinhos.',
    },
  },
};
