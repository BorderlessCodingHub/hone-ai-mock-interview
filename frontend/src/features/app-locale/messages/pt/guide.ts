import type { GuideMessages } from "../en/guide";

/** Brazilian Portuguese copy for the `guide` namespace. Same shape as en. */
export const guide: GuideMessages = {
  page: {
    eyebrow: "Guia da entrevista",
    title: "Como ir bem na entrevista",
    intro:
      "Toda resposta é avaliada em 5 pontos, ao mesmo tempo. Não basta acertar o conceito: o entrevistador quer ver como você pensa e o que você já fez.",
    criteriaNavLabel: "Os 5 critérios",
    backToDashboard: "Voltar ao painel",
  },
  card: {
    whatItIs: "O que é",
    question: "Pergunta",
    weak: "Resposta fraca",
    strong: "Resposta forte",
    tip: "Dica",
  },
  criteria: {
    answersTheQuestion: {
      name: "Responde à pergunta",
      whatItIs:
        "Você vai direto ao que foi perguntado, sem fugir para outro assunto.",
      question: "Como você deixaria mais rápido um endpoint de API lento?",
      weak: "Na minha última empresa a gente tinha uma arquitetura de microsserviços rodando em Kubernetes, com vários serviços, e o time usava várias linguagens…",
      strong:
        "Primeiro eu mediria onde o tempo é gasto e atacaria o maior custo, que costuma ser o banco: perfilar a requisição, criar o índice que falta e cachear o que se repete.",
      tip: "Comece pela resposta e só depois contextualize.",
    },
    evidenceAndImpact: {
      name: "Evidência e impacto",
      whatItIs:
        "Um caso real seu, com números: o que você fez e o que mudou por causa disso.",
      question: "Me conte de um problema de performance que você resolveu.",
      weak: "A gente melhorou bastante a performance do sistema.",
      strong:
        "Eu perfilei a API de checkout, achei uma query N+1 e troquei por um único join. A latência p95 caiu de 4,5 s para 50 ms.",
      tip: "Diga o que você fez, na primeira pessoa, e o resultado medido.",
    },
    tradeOffs: {
      name: "Trade-offs",
      whatItIs: "Por que essa escolha e não outra, e quanto ela custou.",
      question: "Por que você usou Redis para cache?",
      weak: "Porque o Redis é rápido e todo mundo usa.",
      strong:
        "Escolhi Redis em vez de cache em memória porque rodamos 6 instâncias e precisávamos de um cache compartilhado. O preço foi mais um serviço para operar e cerca de 1 ms de rede por leitura.",
      tip: "“Escolhi X porque…, o preço foi…”",
    },
    technicalDepth: {
      name: "Profundidade técnica",
      whatItIs:
        "Você entende como funciona por baixo, não só o nome do conceito.",
      question: "O que um índice de banco de dados faz?",
      weak: "Deixa as queries mais rápidas.",
      strong:
        "Normalmente é uma B-tree na coluna, então a busca custa O(log n) em vez de varrer a tabela. Não ajuda quando o filtro pega quase todas as linhas ou envolve a coluna numa função, e toda escrita paga para mantê-lo atualizado.",
      tip: "Explique o mecanismo e um caso em que ele falha.",
    },
    structureAndClarity: {
      name: "Estrutura e clareza",
      whatItIs: "Uma resposta organizada e fácil de seguir.",
      question: "Me conte de uma discordância com alguém do time.",
      weak: "Então, era um projeto complicado, e tinha esse outro dev, e a gente conversou bastante, e no fim meio que deu certo, eu acho, depois de um tempo…",
      strong:
        "Situação: discordamos sobre lançar uma feature sem testes. Tarefa: eu era responsável pelo release. Ação: propus lançar atrás de uma flag, com testes só no fluxo de pagamento. Resultado: entregamos no prazo, sem nenhum incidente.",
      tip: "Contexto → ação → resultado, em 1 a 2 minutos. Em perguntas comportamentais, use STAR.",
    },
  },
  annotated: {
    title: "Uma resposta forte, comentada",
    description:
      "Cada trecho desta resposta está marcado com o critério que ele atende.",
    question:
      "Me conte de uma vez em que você melhorou a performance de um sistema.",
    legend: "Critério",
    parts: {
      p1: "Reduzi a API de checkout de 4,5 segundos para 50 ms removendo uma query N+1.",
      p2: "O checkout estava lento, e o abandono subia nas promoções.",
      p3: "Eu conduzi a investigação: perfilei o endpoint e vi que o carrinho carregava cada item com uma query própria.",
      p4: "O ORM fazia uma query por item, então um carrinho com 30 itens gerava 31 idas ao Postgres.",
      p5: "Pensei em cachear o carrinho, mas reescrevi como um único join, porque invalidar o cache a cada mudança de preço era arriscado.",
      p6: "O p95 caiu para 50 ms, e o abandono caiu 12% nas duas semanas seguintes.",
    },
  },
  mistakes: {
    title: "Erros comuns",
    items: {
      nameOnly: {
        title: "Responder só com o nome do conceito",
        description:
          "“Eu usaria cache.” Diga como funciona e por que serve para esse caso.",
      },
      weDid: {
        title: "Dizer “a gente fez” sem o seu papel",
        description:
          "Quem está sendo avaliado é você. Diga o que você decidiu e fez.",
      },
      skipping: {
        title: "Pular a pergunta",
        description:
          "Em vez de “não sei”, diga “não sei, mas eu faria assim…” e pense em voz alta.",
      },
      rambling: {
        title: "Falar sem chegar a lugar nenhum",
        description:
          "Resposta longa sem conclusão esconde o que você sabe. Responda primeiro, depois explique.",
      },
    },
  },
  checklist: {
    title: "Antes de começar",
    description: "Uma checagem rápida para ler logo antes da entrevista.",
    items: {
      stories:
        "Separe 2 ou 3 histórias do seu currículo, cada uma com um número que mostre o resultado.",
      role: "Em cada história, saiba o seu papel, a decisão que tomou e por quê.",
      tradeOff:
        "Tenha um trade-off pronto: o que você escolheu e do que abriu mão.",
      answerFirst: "Abra toda resposta com a resposta direta.",
      unknown: "Se não souber, diga e mostre como você descobriria.",
    },
  },
  tips: {
    eyebrow: "Comece por aqui",
    title: "Cinco hábitos que aumentam sua nota",
    seeGuide: "Como ir bem",
    listLabel: "Dicas para a entrevista",
    items: {
      answerFirst: "Comece pela resposta e depois contextualize.",
      evidence: "Diga o que você fez, com números.",
      tradeOffs: "Explique por que A e não B.",
      unknown: "Não sabe? Diga “eu faria assim…”",
      star: "Pergunta comportamental? Use STAR: situação, tarefa, ação, resultado.",
    },
  },
  practiceLink: "Veja como você será avaliado",
  levels: {
    title: "O que o recrutador espera de você",
    sectionTitle: "O que muda por nível",
    sectionIntro:
      "Os 5 critérios são os mesmos em todos os níveis. O que muda é a profundidade das perguntas e o que conta como uma resposta forte.",
    showMore: "O que ele observa",
    dashboardPrefix: (level: string) => `Nível ${level}:`,
    seeAll: "Ver todos os níveis",
    items: {
      entry: {
        sentence:
          "Foque nos fundamentos e na lógica. Ninguém espera que você saiba tudo, mas sim como você pensa para resolver.",
        bullets: {
          first: "Fundamentos explicados com clareza, com as suas palavras.",
          second:
            "Seu raciocínio passo a passo, mesmo quando não tiver certeza.",
          third: "Se travar, uma pista basta: use e siga em frente.",
        },
      },
      mid: {
        sentence:
          "Treine sua autonomia. Mostre que você domina a ferramenta, prevê casos de borda e entrega soluções sustentáveis.",
        bullets: {
          first: "Exemplos concretos e reais do seu trabalho, não teoria.",
          second:
            "Os motivos e os trade-offs de cada decisão, não só o que você fez.",
          third: "Resposta vaga leva a um pedido de exemplo concreto.",
        },
      },
      senior: {
        sentence:
          "O jogo aqui é arquitetura e trade-offs. Pratique defender suas escolhas técnicas com clareza e visão de negócio.",
        bullets: {
          first:
            "Trade-offs e riscos levantados por conta própria, antes de alguém perguntar.",
          second: "Noção de escala: o que quebra quando o sistema cresce.",
          third:
            "O lado da organização, como conseguir o apoio de outros times.",
        },
      },
    },
  },
};
