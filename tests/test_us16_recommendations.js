// tests/test_us16_recommendations.js
import assert from 'node:assert'
import {
  calculatePerformanceBySubject,
  buildRecommendedStudyTrack,
  extractAllUserAnswers
} from '../src/utils/performanceAnalytics.js'
import { INITIAL_QUESTIONS } from '../src/data/initialQuestions.js'

console.log('🧪 Iniciando suíte de testes completa para a US16 (Recomendações Personalizadas)...')

// =========================================================================
// Teste 1: Extração de eventos de resposta de múltiplas fontes
// =========================================================================
{
  const mockSimulado = [
    {
      id: 'SIM-1',
      completedAt: '2026-11-20T10:00:00Z',
      questions: [
        { id: 'Q-101', category: 'Estruturas de Dados e Algoritmos', isCorrect: true, userAnswer: 'B' },
        { id: 'Q-105', category: 'Sistemas Operacionais', isCorrect: false, userAnswer: 'A' }
      ]
    }
  ]

  const mockTrack = {
    areaId: 'track-1',
    updatedAt: '2026-11-21T10:00:00Z',
    questions: [
      { id: 'Q-102', category: 'Sistemas de Bancos de Dados', status: 'completed', isCorrect: true, userAnswer: 'A' },
      { id: 'Q-103', category: 'Redes de Computadores', status: 'completed', isCorrect: false, userAnswer: 'B' },
      { id: 'Q-104', category: 'Teoria da Computação', status: 'in_progress', isCorrect: null, userAnswer: null }
    ]
  }

  const mockQuiz = [
    {
      id: 'QUIZ-1',
      timestamp: '2026-11-22T10:00:00Z',
      questions: [
        { id: 'Q-105', category: 'Sistemas Operacionais', isCorrect: false, userAnswer: 'D' }
      ]
    }
  ]

  const events = extractAllUserAnswers({
    simuladoHistory: mockSimulado,
    studyTrack: mockTrack,
    quizHistory: mockQuiz
  })

  // Deve extrair 2 do simulado + 2 da trilha (apenas completed) + 1 do quiz = 5 eventos
  assert.strictEqual(events.length, 5, 'Deve extrair exatamente 5 respostas de todas as fontes')
  console.log('✅ Teste 1: Extração unificada de respostas de simulado, trilha e quiz concluída com sucesso.')
}

// =========================================================================
// Teste 2: Ordenação rigorosa por MENORES NOTAS (US16 objetivo principal)
// =========================================================================
{
  const mockSimulado = [
    {
      id: 'SIM-10',
      completedAt: '2026-11-25T14:00:00Z',
      questions: [
        // Sistemas Operacionais: 0% de acerto (0/2)
        { id: 'Q-SO-1', category: 'Sistemas Operacionais', isCorrect: false, userAnswer: 'A' },
        { id: 'Q-SO-2', category: 'Sistemas Operacionais', isCorrect: false, userAnswer: 'C' },

        // Teoria da Computação: 33% de acerto (1/3)
        { id: 'Q-TC-1', category: 'Teoria da Computação', isCorrect: true, userAnswer: 'D' },
        { id: 'Q-TC-2', category: 'Teoria da Computação', isCorrect: false, userAnswer: 'A' },
        { id: 'Q-TC-3', category: 'Teoria da Computação', isCorrect: false, userAnswer: 'B' },

        // Redes de Computadores: 50% de acerto (1/2)
        { id: 'Q-RC-1', category: 'Redes de Computadores', isCorrect: true, userAnswer: 'C' },
        { id: 'Q-RC-2', category: 'Redes de Computadores', isCorrect: false, userAnswer: 'B' },

        // Sistemas de Bancos de Dados: 100% de acerto (2/2)
        { id: 'Q-BD-1', category: 'Sistemas de Bancos de Dados', isCorrect: true, userAnswer: 'A' },
        { id: 'Q-BD-2', category: 'Sistemas de Bancos de Dados', isCorrect: true, userAnswer: 'C' }
      ]
    }
  ]

  const diagnosis = calculatePerformanceBySubject({
    simuladoHistory: mockSimulado,
    allQuestions: INITIAL_QUESTIONS
  })

  // Valida o ordenamento:
  // 1º: Sistemas Operacionais (0%)
  // 2º: Teoria da Computação (33%)
  // 3º: Redes de Computadores (50%)
  assert.strictEqual(diagnosis.subjects[0].subject, 'Sistemas Operacionais')
  assert.strictEqual(diagnosis.subjects[0].accuracyPercent, 0)
  assert.strictEqual(diagnosis.subjects[0].status, 'critical')

  assert.strictEqual(diagnosis.subjects[1].subject, 'Teoria da Computação')
  assert.strictEqual(diagnosis.subjects[1].accuracyPercent, 33)
  assert.strictEqual(diagnosis.subjects[1].status, 'critical')

  assert.strictEqual(diagnosis.subjects[2].subject, 'Redes de Computadores')
  assert.strictEqual(diagnosis.subjects[2].accuracyPercent, 50)
  assert.strictEqual(diagnosis.subjects[2].status, 'critical')

  // Bancos de Dados deve estar classificado como 'mastered' (100%)
  const bd = diagnosis.subjects.find((s) => s.subject === 'Sistemas de Bancos de Dados')
  assert.strictEqual(bd.accuracyPercent, 100)
  assert.strictEqual(bd.status, 'mastered')

  // Total de críticos deve ser exatamente 3
  assert.strictEqual(diagnosis.criticalSubjects.length, 3)
  console.log('✅ Teste 2: Ordenação por menores notas (0% -> 33% -> 50% -> 100%) validada com sucesso.')
}

// =========================================================================
// Teste 3: Geração de Trilha Personalizada focada nas fraquezas
// =========================================================================
{
  const targetWeakSubjects = ['Sistemas Operacionais', 'Teoria da Computação']
  const missedQuestionIds = ['Q-104', 'Q-105']

  const generatedTrack = buildRecommendedStudyTrack({
    targetSubjectNames: targetWeakSubjects,
    allQuestions: INITIAL_QUESTIONS,
    missedQuestionIds,
    trackSize: 5
  })

  assert.ok(generatedTrack, 'Trilha deve ser criada com sucesso')
  assert.strictEqual(generatedTrack.isRecommended, true)
  assert.strictEqual(generatedTrack.badge, 'Trilha Personalizada (US16)')
  assert.ok(generatedTrack.areaTitle.includes('Trilha de Reforço'), 'Título deve indicar trilha de reforço')
  assert.ok(generatedTrack.questions.length > 0, 'Deve conter questões')

  // Todas as questões geradas pertencem aos assuntos críticos
  const allInTarget = generatedTrack.questions.every((q) =>
    targetWeakSubjects.includes(q.category)
  )
  assert.strictEqual(allInTarget, true, 'Todas as questões da trilha devem focar nos assuntos com menor nota')

  // Status inicial de cada item
  generatedTrack.questions.forEach((q) => {
    assert.strictEqual(q.status, 'not_started', 'Itens devem iniciar como not_started')
    assert.strictEqual(q.userAnswer, null)
    assert.strictEqual(q.isCorrect, null)
  })

  console.log('✅ Teste 3: Geração de Trilha Personalizada de Reforço validada com sucesso.')
}

// =========================================================================
// Teste 4: Caso de borda - Candidato novato sem histórico
// =========================================================================
{
  const emptyDiagnosis = calculatePerformanceBySubject({
    simuladoHistory: [],
    studyTrack: null,
    quizHistory: [],
    allQuestions: INITIAL_QUESTIONS
  })

  assert.strictEqual(emptyDiagnosis.overallStats.hasHistory, false)
  assert.strictEqual(emptyDiagnosis.overallStats.totalAnswered, 0)
  assert.strictEqual(emptyDiagnosis.criticalSubjects.length, 0)
  assert.ok(emptyDiagnosis.untestedSubjects.length > 0, 'Todos os assuntos devem constar como untested')

  // Geração de trilha sem histórico deve usar fallback padrão seguro do edital
  const fallbackTrack = buildRecommendedStudyTrack({
    targetSubjectNames: [],
    allQuestions: INITIAL_QUESTIONS,
    trackSize: 5
  })

  assert.ok(fallbackTrack)
  assert.ok(fallbackTrack.questions.length > 0)
  console.log('✅ Teste 4: Tratamento de caso de borda (sem histórico prévio) validado com sucesso.')
}

// =========================================================================
// Teste 5: Trilha de Prática Isolada para um Único Assunto
// =========================================================================
{
  const singleSubjectTrack = buildRecommendedStudyTrack({
    targetSubjectNames: ['Estruturas de Dados e Algoritmos'],
    allQuestions: INITIAL_QUESTIONS,
    trackSize: 3,
    customTitle: 'Trilha Focada: Estruturas de Dados e Algoritmos'
  })

  assert.strictEqual(singleSubjectTrack.areaTitle, 'Trilha Focada: Estruturas de Dados e Algoritmos')
  assert.ok(singleSubjectTrack.questions.every((q) => q.category === 'Estruturas de Dados e Algoritmos'))
  console.log('✅ Teste 5: Prática isolada de assunto específico validada com sucesso.')
}

console.log('🎉 TODOS OS TESTES DA US16 PASSARAM COM 100% DE SUCESSO!')
