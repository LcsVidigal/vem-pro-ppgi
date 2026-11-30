// src/utils/performanceAnalytics.js
// Diagnóstico de desempenho do usuário e motor de recomendação personalizada (US16)

// Dicas de estudo e referências prioritárias baseadas no edital PPGI UFAM
export const SUBJECT_STUDY_TIPS = {
  'Estruturas de Dados e Algoritmos': {
    focus: 'Árvores binárias balanceadas (AVL e Rubro-Negra), Heaps, complexidade assintótica (Notação Big-O) e busca em grafos (DFS/BFS).',
    ref: 'Cormen et al. (Algoritmos: Teoria e Prática)'
  },
  'Análise de Algoritmos': {
    focus: 'Teorema Mestre, relações de recorrência, algoritmos gulosos e programação dinâmica.',
    ref: 'Kleinberg & Tardos (Algorithm Design)'
  },
  'Grafos': {
    focus: 'Representações (matriz vs lista de adjacência), caminhos mínimos (Dijkstra, Bellman-Ford) e árvore geradora mínima (Kruskal, Prim).',
    ref: 'Sedgewick & Wayne (Algorithms)'
  },
  'Sistemas de Bancos de Dados': {
    focus: 'Controle de concorrência, transações e propriedades ACID, normalização (1FN, 2FN, 3FN, BCNF) e álgebra relacional.',
    ref: 'Silberschatz, Korth & Sudarshan (Sistemas de Banco de Dados)'
  },
  'Engenharia de Software': {
    focus: 'Padrões de projeto GoF (Factory, Singleton, Observer, Strategy), ciclo de vida, Scrum/Kanban e testes de software.',
    ref: 'Pressman (Engenharia de Software) / Gamma et al. (Design Patterns)'
  },
  'Redes de Computadores': {
    focus: 'Modelos OSI e TCP/IP, protocolos de transporte (TCP vs UDP, janelas deslizantes), DNS, roteamento IP e sub-redes.',
    ref: 'Kurose & Ross / Tanenbaum (Redes de Computadores)'
  },
  'Sistemas Operacionais': {
    focus: 'Gerenciamento de processos, escalonamento preemptivo vs cooperativo, condições de Coffman para Deadlocks e memória virtual (paginação).',
    ref: 'Silberschatz & Galvin / Tanenbaum (Sistemas Operacionais Modernos)'
  },
  'Inteligência Artificial': {
    focus: 'Algoritmos de busca heurística (A*, Gulosa), funções de custo admissíveis, aprendizado supervisionado e redes neurais.',
    ref: 'Russell & Norvig (Inteligência Artificial: Uma Abordagem Moderna)'
  },
  'Teoria da Computação': {
    focus: 'Hierarquia de Chomsky, autômatos finitos, linguagens livres de contexto, Máquinas de Turing e Tese de Church-Turing.',
    ref: 'Sipser (Introdução à Teoria da Computação) / Hopcroft & Ullman'
  },
  'Compiladores': {
    focus: 'Fases da compilação: análise léxica, sintática (parsers LL/LR), semântica e geração de código intermediário.',
    ref: 'Aho, Lam, Sethi & Ullman (O Livro do Dragão)'
  },
  'Lógica para Computação': {
    focus: 'Lógica proposicional, tabelas-verdade, equivalências lógicas, quantificadores e lógica de predicados de primeira ordem.',
    ref: 'Huth & Ryan (Logic in Computer Science)'
  },
  'Arquitetura de Computadores': {
    focus: 'Hierarquia de memória (registradores, caches L1/L2, RAM, SSD), pipelines de CPU, registradores e organização Von Neumann.',
    ref: 'Patterson & Hennessy (Organização e Projeto de Computadores)'
  }
}

/**
 * Coleta todas as respostas dadas pelo usuário no histórico de simulados,
 * trilhas ativas e modo livre, normalizando em eventos de resposta.
 */
export function extractAllUserAnswers({
  simuladoHistory = [],
  studyTrack = null,
  quizHistory = []
}) {
  const events = []

  // 1. Histórico de Simulados Cronometrados
  if (Array.isArray(simuladoHistory)) {
    simuladoHistory.forEach((attempt) => {
      if (Array.isArray(attempt.questions)) {
        attempt.questions.forEach((q) => {
          if (q.category && (q.userAnswer !== undefined || q.isCorrect !== undefined)) {
            events.push({
              questionId: q.id,
              category: q.category.trim(),
              prompt: q.prompt,
              userAnswer: q.userAnswer || null,
              correctAnswer: q.correctAnswer,
              isCorrect: Boolean(q.isCorrect),
              source: 'simulado',
              sourceId: attempt.id,
              timestamp: attempt.completedAt || attempt.startedAt || new Date().toISOString()
            })
          }
        })
      }
    })
  }

  // 2. Trilha de Estudos Ativa
  if (studyTrack && Array.isArray(studyTrack.questions)) {
    studyTrack.questions.forEach((q) => {
      if (q.status === 'completed' && q.category) {
        events.push({
          questionId: q.id,
          category: q.category.trim(),
          prompt: q.prompt,
          userAnswer: q.userAnswer || null,
          correctAnswer: q.correctAnswer,
          isCorrect: Boolean(q.isCorrect),
          source: 'track',
          sourceId: studyTrack.areaId,
          timestamp: studyTrack.updatedAt || studyTrack.createdAt || new Date().toISOString()
        })
      }
    })
  }

  // 3. Histórico do Modo Livre (se houver)
  if (Array.isArray(quizHistory)) {
    quizHistory.forEach((attempt) => {
      if (Array.isArray(attempt.questions)) {
        attempt.questions.forEach((q) => {
          if (q.category && (q.userAnswer !== undefined || q.isCorrect !== undefined)) {
            events.push({
              questionId: q.id,
              category: q.category.trim(),
              prompt: q.prompt,
              userAnswer: q.userAnswer || null,
              correctAnswer: q.correctAnswer,
              isCorrect: Boolean(q.isCorrect),
              source: 'quiz',
              sourceId: attempt.id || 'quiz',
              timestamp: attempt.timestamp || new Date().toISOString()
            })
          }
        })
      }
    })
  }

  return events
}

/**
 * Agrupa o desempenho do candidato por assunto e calcula as notas e prioridades.
 * Os assuntos são ordenados das MENORES notas para as MAIORES notas.
 */
export function calculatePerformanceBySubject({
  simuladoHistory = [],
  studyTrack = null,
  quizHistory = [],
  allQuestions = []
}) {
  const answerEvents = extractAllUserAnswers({ simuladoHistory, studyTrack, quizHistory })

  // Mapeia todas as categorias conhecidas a partir do pool de questões e dicas
  const categoriesSet = new Set(Object.keys(SUBJECT_STUDY_TIPS))
  allQuestions.forEach((q) => {
    if (q.category) categoriesSet.add(q.category.trim())
  })
  answerEvents.forEach((ev) => {
    if (ev.category) categoriesSet.add(ev.category)
  })

  // Agrupa respostas por categoria
  const mapByCategory = {}
  categoriesSet.forEach((cat) => {
    mapByCategory[cat] = {
      subject: cat,
      totalAnswered: 0,
      correctCount: 0,
      wrongCount: 0,
      accuracyPercent: 0,
      missedQuestionIds: new Set(),
      lastAnsweredAt: null,
      tip: SUBJECT_STUDY_TIPS[cat] || {
        focus: 'Revise os conceitos fundamentais e resolva exercícios práticos deste tema.',
        ref: 'Bibliografia recomendada pelo Edital do PPGI UFAM'
      },
      availableQuestionsCount: allQuestions.filter((q) => q.category && q.category.trim() === cat).length
    }
  })

  // Processa as respostas
  answerEvents.forEach((ev) => {
    const entry = mapByCategory[ev.category]
    if (entry) {
      entry.totalAnswered++
      if (ev.isCorrect) {
        entry.correctCount++
      } else {
        entry.wrongCount++
        if (ev.questionId) {
          entry.missedQuestionIds.add(ev.questionId)
        }
      }

      if (!entry.lastAnsweredAt || new Date(ev.timestamp) > new Date(entry.lastAnsweredAt)) {
        entry.lastAnsweredAt = ev.timestamp
      }
    }
  })

  // Converte em array e calcula percentuais
  const subjectsArray = Object.values(mapByCategory).map((item) => {
    const accuracy =
      item.totalAnswered > 0
        ? Math.round((item.correctCount / item.totalAnswered) * 100)
        : 0

    let status = 'untested'
    if (item.totalAnswered > 0) {
      if (accuracy < 60) {
        status = 'critical' // Menores notas -> foco urgente de estudo
      } else if (accuracy < 80) {
        status = 'moderate' // Desempenho intermediário -> reforço recomendado
      } else {
        status = 'mastered' // Ponto forte
      }
    }

    return {
      ...item,
      missedQuestionIds: Array.from(item.missedQuestionIds),
      accuracyPercent: accuracy,
      status
    }
  })

  // Ordenação prioritária (US16):
  // 1. Assuntos TESTADOS com MENORES NOTAS (accuracyPercent crescente: 0%, 20%, 33%, 50%...)
  // 2. Havendo empate na nota, maior número de erros (wrongCount decrescente)
  // 3. Assuntos não testados ('untested')
  // 4. Assuntos com maiores notas ('mastered')
  subjectsArray.sort((a, b) => {
    // Ambos testados
    if (a.totalAnswered > 0 && b.totalAnswered > 0) {
      if (a.accuracyPercent !== b.accuracyPercent) {
        return a.accuracyPercent - b.accuracyPercent // Menor nota primeiro!
      }
      return b.wrongCount - a.wrongCount // Mais erros primeiro
    }

    // Um testado e outro não
    if (a.totalAnswered > 0 && b.totalAnswered === 0) {
      // Se a nota foi baixa (< 70%), ele tem mais prioridade que um não testado
      if (a.accuracyPercent < 70) return -1
      return 1
    }
    if (a.totalAnswered === 0 && b.totalAnswered > 0) {
      if (b.accuracyPercent < 70) return 1
      return -1
    }

    // Ambos não testados: ordem alfabética
    return a.subject.localeCompare(b.subject)
  })

  // Divisões semânticas para interface
  const criticalSubjects = subjectsArray.filter((s) => s.status === 'critical')
  const moderateSubjects = subjectsArray.filter((s) => s.status === 'moderate')
  const masteredSubjects = subjectsArray.filter((s) => s.status === 'mastered')
  const untestedSubjects = subjectsArray.filter((s) => s.status === 'untested')

  // Estatísticas globais
  const totalAnsweredAll = answerEvents.length
  const totalCorrectAll = answerEvents.filter((e) => e.isCorrect).length
  const overallAccuracy =
    totalAnsweredAll > 0 ? Math.round((totalCorrectAll / totalAnsweredAll) * 100) : 0

  return {
    subjects: subjectsArray,
    criticalSubjects,
    moderateSubjects,
    masteredSubjects,
    untestedSubjects,
    overallStats: {
      totalAnswered: totalAnsweredAll,
      totalCorrect: totalCorrectAll,
      totalWrong: totalAnsweredAll - totalCorrectAll,
      overallAccuracy,
      hasHistory: totalAnsweredAll > 0,
      totalSimulados: Array.isArray(simuladoHistory) ? simuladoHistory.length : 0
    }
  }
}

/**
 * Gera um objeto de Trilha de Estudos estruturada com os assuntos em que
 * o candidato teve as menores notas ou que foram explicitamente selecionados.
 */
export function buildRecommendedStudyTrack({
  targetSubjectNames = [],
  allQuestions = [],
  missedQuestionIds = [],
  trackSize = 10,
  customTitle = null
}) {
  if (!Array.isArray(allQuestions) || allQuestions.length === 0) {
    return null
  }

  // Se não foi informada lista de assuntos, escolhe fallback padrão das disciplinas do edital
  let subjectsToInclude = [...targetSubjectNames]
  if (subjectsToInclude.length === 0) {
    subjectsToInclude = [
      'Estruturas de Dados e Algoritmos',
      'Sistemas Operacionais',
      'Sistemas de Bancos de Dados',
      'Redes de Computadores'
    ]
  }

  // Questões disponíveis para os assuntos alvo
  const targetQuestions = allQuestions.filter(
    (q) => q.category && subjectsToInclude.includes(q.category.trim())
  )

  // Separa questões que o usuário já errou para priorizar reforço direto
  const missedSet = new Set(missedQuestionIds)
  const priorityMissed = targetQuestions.filter((q) => missedSet.has(q.id))
  const otherTargetQuestions = targetQuestions.filter((q) => !missedSet.has(q.id))

  // Embaralha para variedade
  const shuffle = (list) => {
    const copy = [...list]
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[copy[i], copy[j]] = [copy[j], copy[i]]
    }
    return copy
  }

  const selectedQuestions = [
    ...shuffle(priorityMissed),
    ...shuffle(otherTargetQuestions)
  ].slice(0, Math.max(1, trackSize))

  // Se o total for zero (assuntos sem nenhuma questão no banco), complementa do banco geral
  if (selectedQuestions.length === 0) {
    const fallback = allQuestions.slice(0, Math.min(trackSize, allQuestions.length))
    selectedQuestions.push(...shuffle(fallback))
  }

  const subjectsDisplay = subjectsToInclude.slice(0, 3).join(', ') +
    (subjectsToInclude.length > 3 ? ` e mais ${subjectsToInclude.length - 3} assunto(s)` : '')

  const title =
    customTitle ||
    `Trilha de Reforço: ${subjectsToInclude.slice(0, 2).join(' & ')}`

  const description = `Trilha de estudos personalizada gerada automaticamente com base no seu histórico de desempenho. Foco concentrado nos assuntos em que você precisa melhorar notas: ${subjectsDisplay}.`

  return {
    areaId: `reforco-${Date.now()}`,
    areaTitle: title,
    areaDescription: description,
    badge: 'Trilha Personalizada (US16)',
    isRecommended: true,
    targetSubjects: subjectsToInclude,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    questions: selectedQuestions.map((q, idx) => ({
      id: q.id,
      prompt: q.prompt,
      category: q.category,
      options: q.options || [],
      correctAnswer: q.correctAnswer || 'A',
      explanation: q.explanation || '',
      author: q.author || 'Banca Examinadora PPGI UFAM',
      status: 'not_started',
      userAnswer: null,
      isCorrect: null,
      order: idx + 1
    }))
  }
}
