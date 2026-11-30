import { useState, useMemo } from 'react'
import {
  calculatePerformanceBySubject,
  buildRecommendedStudyTrack
} from '../utils/performanceAnalytics'
import './StudentRecommendations.css'

export default function StudentRecommendations({
  simuladoHistory = [],
  studyTrack = null,
  quizHistory = [],
  allQuestions = [],
  onBack,
  onGenerateTrack,
  onStartSimulado,
  onViewActiveTrack
}) {
  // 1. Calcula o diagnóstico de desempenho por assunto
  const performanceData = useMemo(() => {
    return calculatePerformanceBySubject({
      simuladoHistory,
      studyTrack,
      quizHistory,
      allQuestions
    })
  }, [simuladoHistory, studyTrack, quizHistory, allQuestions])

  const {
    subjects,
    criticalSubjects,
    moderateSubjects,
    masteredSubjects,
    untestedSubjects,
    overallStats
  } = performanceData

  // 2. Estado de assuntos selecionados para geração da trilha personalizada
  // Por padrão, seleciona os assuntos críticos (menores notas); se não houver, seleciona moderados ou primeiros da lista
  const [selectedSubjects, setSelectedSubjects] = useState(() => {
    if (criticalSubjects.length > 0) {
      return criticalSubjects.map((s) => s.subject)
    }
    if (moderateSubjects.length > 0) {
      return moderateSubjects.map((s) => s.subject)
    }
    return subjects.slice(0, 3).map((s) => s.subject)
  })

  // Quantidade de questões para a trilha de reforço (5, 10, 15)
  const [trackQuestionCount, setTrackQuestionCount] = useState(10)

  // Filtro de exibição na grade de assuntos: 'all' | 'critical' | 'moderate' | 'mastered' | 'untested'
  const [filterTab, setFilterTab] = useState('all')
  const [searchQuery, setSearchQuery] = useState('')

  // Feedback de geração
  const [isGenerating, setIsGenerating] = useState(false)
  const [feedbackMessage, setFeedbackMessage] = useState(null)

  // Alterna seleção de um assunto no painel de geração de trilha
  const handleToggleSubject = (subjectName) => {
    setSelectedSubjects((prev) => {
      if (prev.includes(subjectName)) {
        if (prev.length === 1) return prev // Mantém pelo menos 1 selecionado
        return prev.filter((s) => s !== subjectName)
      } else {
        return [...prev, subjectName]
      }
    })
  }

  // Gera a trilha recomendada e aciona o callback da área do aluno
  const handleBuildTrack = async (customSubjectList = null, customTitle = null) => {
    setIsGenerating(true)
    setFeedbackMessage(null)

    const subjectsToUse = customSubjectList || selectedSubjects
    // Coleta IDs de questões que o usuário errou nesses assuntos
    const relevantMissedIds = subjects
      .filter((s) => subjectsToUse.includes(s.subject))
      .flatMap((s) => s.missedQuestionIds || [])

    const newTrack = buildRecommendedStudyTrack({
      targetSubjectNames: subjectsToUse,
      allQuestions,
      missedQuestionIds: relevantMissedIds,
      trackSize: trackQuestionCount,
      customTitle
    })

    if (!newTrack) {
      setFeedbackMessage({ type: 'error', text: 'Não foi possível gerar a trilha. Verifique as questões disponíveis.' })
      setIsGenerating(false)
      return
    }

    setFeedbackMessage({
      type: 'success',
      text: `Trilha de reforço gerada com sucesso com ${newTrack.questions.length} questões!`
    })

    setTimeout(() => {
      setIsGenerating(false)
      if (onGenerateTrack) {
        onGenerateTrack(newTrack)
      }
    }, 400)
  }

  // Gera trilha focada exclusivamente em um assunto específico clicado pelo usuário
  const handlePracticeSingleSubject = (subjectItem) => {
    handleBuildTrack(
      [subjectItem.subject],
      `Trilha Focada: ${subjectItem.subject}`
    )
  }

  // Filtra assuntos da lista conforme aba ativa e busca
  const filteredSubjects = useMemo(() => {
    return subjects.filter((s) => {
      // Filtro por tab
      if (filterTab === 'critical' && s.status !== 'critical') return false
      if (filterTab === 'moderate' && s.status !== 'moderate') return false
      if (filterTab === 'mastered' && s.status !== 'mastered') return false
      if (filterTab === 'untested' && s.status !== 'untested') return false

      // Filtro de busca
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase()
        const matchName = s.subject.toLowerCase().includes(query)
        const matchTip = s.tip?.focus?.toLowerCase().includes(query)
        if (!matchName && !matchTip) return false
      }

      return true
    })
  }, [subjects, filterTab, searchQuery])

  return (
    <div className="recommendations-container">
      {/* Top Bar de Navegação */}
      <div className="recommendations-top-bar">
        <button onClick={onBack} className="track-back-btn">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <polyline points="15 18 9 12 15 6" />
          </svg>
          Voltar ao Painel do Aluno
        </button>

        <div className="top-bar-actions">
          {studyTrack && (
            <button onClick={onViewActiveTrack} className="nav-btn nav-btn-outline">
              📖 Minha Trilha Ativa
            </button>
          )}
          <button
            onClick={onStartSimulado}
            className="nav-btn nav-btn-primary"
            style={{ background: '#f59e0b', borderColor: '#f59e0b' }}
          >
            ⏱️ Realizar Novo Simulado
          </button>
        </div>
      </div>

      {/* Header com Identidade da US16 */}
      <header className="recommendations-header">
        <div className="recommendations-badge">
          🎯 US16 • Diagnóstico Inteligente de Desempenho
        </div>
        <h1>Recomendações Personalizadas de Estudos</h1>
        <p>
          Analisamos seu histórico completo de simulados e exercícios para identificar onde concentrar seus esforços.
          Veja suas <strong>menores notas por matéria</strong> e gere trilhas sob medida para superar suas fraquezas no edital do PPGI UFAM.
        </p>
      </header>

      {/* Alerta de Feedback */}
      {feedbackMessage && (
        <div className={`recommendations-feedback ${feedbackMessage.type}`}>
          {feedbackMessage.text}
        </div>
      )}

      {/* Grid de Métricas do Diagnóstico Geral */}
      <section className="diagnostics-metrics-grid">
        <div className="diagnostic-metric-card">
          <div className="diagnostic-metric-icon purple">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <circle cx="12" cy="12" r="10" />
              <polyline points="12 6 12 12 16 14" />
            </svg>
          </div>
          <div className="diagnostic-metric-info">
            <span className="metric-label">Assertividade Geral</span>
            <span className="metric-value">
              {overallStats.hasHistory ? `${overallStats.overallAccuracy}%` : '--'}
            </span>
            <span className="metric-subtext">
              {overallStats.totalCorrect} acertos de {overallStats.totalAnswered} questões
            </span>
          </div>
        </div>

        <div className="diagnostic-metric-card">
          <div className="diagnostic-metric-icon red">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
            </svg>
          </div>
          <div className="diagnostic-metric-info">
            <span className="metric-label">Assuntos Críticos</span>
            <span className="metric-value" style={{ color: '#ef4444' }}>
              {criticalSubjects.length}
            </span>
            <span className="metric-subtext">Menores notas (&lt; 60% de acerto)</span>
          </div>
        </div>

        <div className="diagnostic-metric-card">
          <div className="diagnostic-metric-icon amber">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
            </svg>
          </div>
          <div className="diagnostic-metric-info">
            <span className="metric-label">Em Desenvolvimento</span>
            <span className="metric-value" style={{ color: '#f59e0b' }}>
              {moderateSubjects.length}
            </span>
            <span className="metric-subtext">Aproveitamento entre 60% e 79%</span>
          </div>
        </div>

        <div className="diagnostic-metric-card">
          <div className="diagnostic-metric-icon green">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
              <polyline points="22 4 12 14.01 9 11.01" />
            </svg>
          </div>
          <div className="diagnostic-metric-info">
            <span className="metric-label">Pontos Fortes</span>
            <span className="metric-value" style={{ color: '#22c55e' }}>
              {masteredSubjects.length}
            </span>
            <span className="metric-subtext">Aproveitamento &ge; 80%</span>
          </div>
        </div>
      </section>

      {/* ======================================================================
          CARD DE AÇÃO: GERAR TRILHA PERSONALIZADA COM OS ASSUNTOS DE MENOR NOTA
          ====================================================================== */}
      <section className="weakness-track-builder-card">
        <div className="builder-header-row">
          <div className="builder-title-block">
            <span className="builder-pill">Recomendação Automatizada</span>
            <h2>Gerar Trilha Focada nas Suas Fraquezas</h2>
            <p>
              O algoritmo selecionou os tópicos onde seu rendimento foi menor.
              Você pode ajustar os assuntos prioritários e gerar uma trilha sob medida para elevar sua pontuação.
            </p>
          </div>

          <div className="builder-count-selector">
            <label>Tamanho da Trilha:</label>
            <div className="count-buttons-group">
              {[5, 10, 15].map((cnt) => (
                <button
                  key={cnt}
                  type="button"
                  className={`count-btn ${trackQuestionCount === cnt ? 'active' : ''}`}
                  onClick={() => setTrackQuestionCount(cnt)}
                >
                  {cnt} questões
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Seleção de Assuntos com Menores Notas */}
        <div className="builder-subjects-picker">
          <span className="picker-label">
            Assuntos incluídos na recomendação (clique para alternar):
          </span>
          <div className="subjects-chips-wrap">
            {subjects.map((item) => {
              const isSelected = selectedSubjects.includes(item.subject)
              const isCritical = item.status === 'critical'
              const isModerate = item.status === 'moderate'
              const isUntested = item.status === 'untested'

              let chipClass = 'subject-chip'
              if (isSelected) chipClass += ' selected'
              if (isCritical) chipClass += ' critical'
              else if (isModerate) chipClass += ' moderate'
              else if (isUntested) chipClass += ' untested'

              return (
                <button
                  key={item.subject}
                  type="button"
                  className={chipClass}
                  onClick={() => handleToggleSubject(item.subject)}
                  title={`${item.subject} - Aproveitamento: ${item.totalAnswered > 0 ? `${item.accuracyPercent}%` : 'Não avaliado'}`}
                >
                  <span className="chip-indicator">
                    {isSelected ? '✓' : '+'}
                  </span>
                  <span className="chip-name">{item.subject}</span>
                  <span className="chip-accuracy">
                    {item.totalAnswered > 0 ? `${item.accuracyPercent}%` : 'Novo'}
                  </span>
                </button>
              )
            })}
          </div>
        </div>

        {/* Rodapé do Construtor de Trilha */}
        <div className="builder-footer-row">
          <div className="builder-summary-info">
            <span>
              📚 <strong>{selectedSubjects.length}</strong> assunto(s) selecionado(s) • Trilha com <strong>{trackQuestionCount}</strong> questões prioritárias.
            </span>
          </div>

          <button
            type="button"
            className="generate-track-hero-btn"
            disabled={isGenerating || selectedSubjects.length === 0}
            onClick={() => handleBuildTrack()}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <polygon points="5 3 19 12 5 21 5 3" />
            </svg>
            {isGenerating ? 'Montando Trilha Sob Medida...' : '🚀 Gerar e Iniciar Trilha de Reforço'}
          </button>
        </div>
      </section>

      {/* ======================================================================
          DIAGNÓSTICO DETALHADO MATÉRIA POR MATÉRIA (RANQUEADO POR MENOR NOTA)
          ====================================================================== */}
      <section className="detailed-breakdown-section">
        <div className="breakdown-header-row">
          <div>
            <h2>Diagnóstico por Assunto (Ordenado por Menores Notas)</h2>
            <p>
              Os assuntos no topo da lista são aqueles em que você teve menor aproveitamento e que mais impactam sua aprovação no PPGI.
            </p>
          </div>

          <input
            type="text"
            className="search-input"
            placeholder="Filtrar por nome do assunto ou conceito..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{ maxWidth: '320px' }}
          />
        </div>

        {/* Abas de Filtro de Severidade */}
        <div className="breakdown-filter-tabs">
          <button
            className={`filter-tab-btn ${filterTab === 'all' ? 'active' : ''}`}
            onClick={() => setFilterTab('all')}
          >
            Todos ({subjects.length})
          </button>
          <button
            className={`filter-tab-btn ${filterTab === 'critical' ? 'active' : ''}`}
            onClick={() => setFilterTab('critical')}
          >
            🚨 Críticos / Menores Notas ({criticalSubjects.length})
          </button>
          <button
            className={`filter-tab-btn ${filterTab === 'moderate' ? 'active' : ''}`}
            onClick={() => setFilterTab('moderate')}
          >
            ⚠️ Em Evolução ({moderateSubjects.length})
          </button>
          <button
            className={`filter-tab-btn ${filterTab === 'mastered' ? 'active' : ''}`}
            onClick={() => setFilterTab('mastered')}
          >
            🌟 Pontos Fortes ({masteredSubjects.length})
          </button>
          <button
            className={`filter-tab-btn ${filterTab === 'untested' ? 'active' : ''}`}
            onClick={() => setFilterTab('untested')}
          >
            ⚪ Não Avaliados ({untestedSubjects.length})
          </button>
        </div>

        {/* Grade de Assuntos */}
        {filteredSubjects.length === 0 ? (
          <div className="empty-subjects-state">
            <h4>Nenhum assunto encontrado para este filtro</h4>
            <p>Tente alterar o filtro de aba ou limpar o termo de pesquisa.</p>
            <button onClick={() => { setFilterTab('all'); setSearchQuery('') }} className="nav-btn nav-btn-outline">
              Ver Todos os Assuntos
            </button>
          </div>
        ) : (
          <div className="subjects-diagnosis-grid">
            {filteredSubjects.map((subjectItem, idx) => {
              const {
                subject,
                totalAnswered,
                correctCount,
                wrongCount,
                accuracyPercent,
                status,
                tip,
                availableQuestionsCount,
                missedQuestionIds
              } = subjectItem

              let badgeText = '⚪ Não Avaliado'
              let badgeClass = 'status-untested'
              let barColor = '#9ca3af'

              if (status === 'critical') {
                badgeText = '🚨 Foco Urgente (Menor Nota)'
                badgeClass = 'status-critical'
                barColor = '#ef4444'
              } else if (status === 'moderate') {
                badgeText = '⚠️ Em Desenvolvimento'
                badgeClass = 'status-moderate'
                barColor = '#f59e0b'
              } else if (status === 'mastered') {
                badgeText = '🌟 Ponto Forte'
                badgeClass = 'status-mastered'
                barColor = '#22c55e'
              }

              return (
                <article key={subject} className={`subject-diagnosis-card ${status}`}>
                  <div className="card-header-top">
                    <div className="subject-meta">
                      <span className="priority-rank-badge">
                        #{idx + 1} Prioridade
                      </span>
                      <span className={`subject-status-badge ${badgeClass}`}>
                        {badgeText}
                      </span>
                    </div>

                    <span className="accuracy-percentage" style={{ color: barColor }}>
                      {totalAnswered > 0 ? `${accuracyPercent}%` : '--'}
                    </span>
                  </div>

                  <h3 className="subject-title">{subject}</h3>

                  {/* Barra de Aproveitamento Visual */}
                  <div className="subject-progress-wrap">
                    <div className="subject-progress-labels">
                      <span>Aproveitamento</span>
                      <span>
                        {totalAnswered > 0
                          ? `${correctCount} acertos de ${totalAnswered} questões`
                          : 'Nenhuma questão respondida ainda'}
                      </span>
                    </div>
                    <div className="subject-progress-track">
                      <div
                        className="subject-progress-fill"
                        style={{
                          width: totalAnswered > 0 ? `${Math.max(6, accuracyPercent)}%` : '0%',
                          background: barColor
                        }}
                      />
                    </div>
                  </div>

                  {/* Detalhes Numéricos de Erros e Questões */}
                  <div className="subject-numbers-row">
                    <span className="num-pill correct">
                      ✓ {correctCount} acertos
                    </span>
                    <span className="num-pill wrong">
                      ✗ {wrongCount} erros
                    </span>
                    <span className="num-pill bank">
                      📚 {availableQuestionsCount} no banco
                    </span>
                    {missedQuestionIds && missedQuestionIds.length > 0 && (
                      <span className="num-pill missed-prioritized" title="Questões que você errou anteriormente serão priorizadas para fixação">
                        🔁 {missedQuestionIds.length} para refazer
                      </span>
                    )}
                  </div>

                  {/* Dica de Conteúdo do Edital PPGI */}
                  {tip && (
                    <div className="subject-tip-box">
                      <div className="tip-header">
                        <span>💡 O que o Edital do PPGI mais cobra:</span>
                      </div>
                      <p className="tip-focus">{tip.focus}</p>
                      {tip.ref && (
                        <span className="tip-ref">📖 Referência: {tip.ref}</span>
                      )}
                    </div>
                  )}

                  {/* Botão de Ação Isolada */}
                  <div className="subject-card-action">
                    <button
                      type="button"
                      className="practice-subject-btn"
                      onClick={() => handlePracticeSingleSubject(subjectItem)}
                    >
                      <span>Praticar apenas este assunto ({availableQuestionsCount} q.)</span>
                      <span>→</span>
                    </button>
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </section>
    </div>
  )
}
