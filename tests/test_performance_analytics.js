// tests/test_performance_analytics.js
import assert from 'node:assert'
import {
  calculatePerformanceBySubject,
  buildRecommendedStudyTrack,
  SUBJECT_STUDY_TIPS
} from '../src/utils/performanceAnalytics.js'
import { INITIAL_QUESTIONS } from '../src/data/initialQuestions.js'

console.log('🧪 Iniciando testes de performanceAnalytics...')

// Test 1: Empty history
{
  const result = calculatePerformanceBySubject({
    simuladoHistory: [],
    studyTrack: null,
    quizHistory: [],
    allQuestions: INITIAL_QUESTIONS
  })

  assert.strictEqual(result.overallStats.hasHistory, false)
  assert.strictEqual(result.overallStats.totalAnswered, 0)
  assert.strictEqual(result.criticalSubjects.length, 0)
  assert.ok(result.untestedSubjects.length > 0, 'Deve listar assuntos não testados')
  console.log('✅ Teste 1 (Histórico vazio) passou com sucesso.')
}

// Test 2: Simulado with errors in specific categories
{
  const mockSimuladoHistory = [
    {
      id: 'SIM-1',
      completedAt: '2026-11-20T10:00:00.000Z',
      questions: [
        // 2 erros em Sistemas Operacionais
        { id: 'Q-105', category: 'Sistemas Operacionais', prompt: 'P1', isCorrect: false, userAnswer: 'A' },
        { id: 'Q-106', category: 'Sistemas Operacionais', prompt: 'P2', isCorrect: false, userAnswer: 'B' },
        // 1 acerto e 1 erro em Redes de Computadores (50%)
        { id: 'Q-103', category: 'Redes de Computadores', prompt: 'P3', isCorrect: true, userAnswer: 'C' },
        { id: 'Q-107', category: 'Redes de Computadores', prompt: 'P4', isCorrect: false, userAnswer: 'A' },
        // 2 acertos em Banco de Dados (100%)
        { id: 'Q-102', category: 'Sistemas de Bancos de Dados', prompt: 'P5', isCorrect: true, userAnswer: 'A' },
        { id: 'Q-108', category: 'Sistemas de Bancos de Dados', prompt: 'P6', isCorrect: true, userAnswer: 'C' }
      ]
    }
  ]

  const result = calculatePerformanceBySubject({
    simuladoHistory: mockSimuladoHistory,
    studyTrack: null,
    quizHistory: [],
    allQuestions: INITIAL_QUESTIONS
  })

  assert.strictEqual(result.overallStats.hasHistory, true)
  assert.strictEqual(result.overallStats.totalAnswered, 6)
  assert.strictEqual(result.overallStats.totalCorrect, 3)
  assert.strictEqual(result.overallStats.overallAccuracy, 50)

  // Sistemas Operacionais: 0% de acerto (0/2) -> Deve ser o primeiro assunto da lista (menor nota!)
  assert.strictEqual(result.subjects[0].subject, 'Sistemas Operacionais')
  assert.strictEqual(result.subjects[0].accuracyPercent, 0)
  assert.strictEqual(result.subjects[0].status, 'critical')
  assert.strictEqual(result.subjects[0].wrongCount, 2)

  // Redes de Computadores: 50% de acerto (1/2) -> Deve ser critical (menor nota que BD)
  assert.strictEqual(result.subjects[1].subject, 'Redes de Computadores')
  assert.strictEqual(result.subjects[1].accuracyPercent, 50)
  assert.strictEqual(result.subjects[1].status, 'critical')

  // Bancos de Dados: 100% de acerto (2/2) -> Deve ser mastered
  const bd = result.subjects.find((s) => s.subject === 'Sistemas de Bancos de Dados')
  assert.ok(bd, 'Banco de dados deve estar nos resultados')
  assert.strictEqual(bd.accuracyPercent, 100)
  assert.strictEqual(bd.status, 'mastered')

  console.log('✅ Teste 2 (Ordenação de menores notas e criticidade) passou com sucesso.')
}

// Test 3: Geração de Trilha Recomendada com Assuntos Críticos
{
  const targetSubjects = ['Sistemas Operacionais', 'Redes de Computadores']
  const missedIds = ['Q-105', 'Q-106']

  const track = buildRecommendedStudyTrack({
    targetSubjectNames: targetSubjects,
    allQuestions: INITIAL_QUESTIONS,
    missedQuestionIds: missedIds,
    trackSize: 5
  })

  assert.ok(track, 'Trilha deve ser gerada')
  assert.strictEqual(track.isRecommended, true)
  assert.ok(track.questions.length >= 3, 'Trilha deve conter questões')
  assert.strictEqual(track.questions[0].status, 'not_started')

  // As primeiras questões devem incluir as que o usuário errou
  const trackQuestionIds = track.questions.map((q) => q.id)
  assert.ok(trackQuestionIds.includes('Q-105') || trackQuestionIds.includes('Q-106'), 'Deve priorizar questões erradas')

  console.log('✅ Teste 3 (Construção da trilha recomendada) passou com sucesso.')
}

console.log('🎉 Todos os testes de performanceAnalytics passaram com 100% de sucesso!')
