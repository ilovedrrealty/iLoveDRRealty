import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ArrowLeft, CheckCircle2, Clock3, ExternalLink, GraduationCap } from 'lucide-react'
import { getLearningProgress, saveLearningProgress, type LearningProgress, type LessonProgress } from '../../api/learning'
import { learningCatalog, learningTracks, localize, modulesForTrack, searchModules, searchTerms, type LearningModule } from '../../data/learning'

type Section = 'courses' | 'glossary' | 'progress' | 'library'
const sections: Section[] = ['courses', 'glossary', 'progress', 'library']
const inputStyle = 'w-full rounded-xl border border-line bg-white px-3 py-2.5 text-sm text-ink focus-visible:outline-coral'
const buttonStyle = 'rounded-xl border border-line bg-white px-4 py-2.5 text-sm font-semibold text-ink hover:border-sea focus-visible:outline-coral disabled:opacity-50 disabled:cursor-not-allowed'
const primaryStyle = 'rounded-xl bg-sea px-4 py-2.5 text-sm font-semibold text-white hover:opacity-90 focus-visible:outline-coral disabled:opacity-50 disabled:cursor-not-allowed'

export function LearningCenter({ library, audience = 'buyer' }: { library: ReactNode; audience?: string }) {
  const { t, i18n } = useTranslation('learning')
  const [params, setParams] = useSearchParams()
  const [progress, setProgress] = useState<LearningProgress | null>(null)
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading')
  const [saving, setSaving] = useState(false)
  const [retry, setRetry] = useState(0)
  const [message, setMessage] = useState('')
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('')
  const [termLimit, setTermLimit] = useState(24)
  const controller = useRef<AbortController | null>(null)
  const requestedSection = params.get('section')
  const section: Section = sections.includes(requestedSection as Section) ? requestedSection as Section : 'courses'
  const requestedTrack = params.get('track') ?? (params.has('lesson') ? 'all' : audience)
  const track = learningTracks.includes(requestedTrack as typeof learningTracks[number]) ? requestedTrack : audience
  const requestedLesson = params.get('lesson')
  const lesson = modulesForTrack(track).find(module => module.id === requestedLesson)
  const trackModules = modulesForTrack(track)
  const completed = trackModules.filter(module => progress?.lessons[module.id]?.complete).length
  const primary = track === 'buyer' ? 'role-buyer-roadmap' : track === 'seller' ? 'role-seller-readiness' : track === 'realtor' ? 'role-realtor-fieldwork' : undefined
  const modules = searchModules(track, query).sort((a, b) => Number(b.id === primary) - Number(a.id === primary))
  const terms = searchTerms(category, query).sort((a, b) => localize(a.term, i18n.language).localeCompare(localize(b.term, i18n.language), i18n.language))

  useEffect(() => {
    const load = new AbortController()
    setProgress(null)
    setState('loading')
    setMessage('')
    void getLearningProgress(load.signal).then(data => {
      if (!load.signal.aborted) { setProgress(data); setState('ready') }
    }).catch(() => { if (!load.signal.aborted) setState('error') })
    return () => load.abort()
  }, [retry])
  useEffect(() => () => controller.current?.abort(), [])
  useEffect(() => setTermLimit(24), [query, category])

  function navigate(next: { section?: Section; track?: string; lesson?: string | null }) {
    setParams(previous => {
      const value = new URLSearchParams(previous)
      if (next.section) value.set('section', next.section)
      if (next.track) value.set('track', next.track)
      if (next.lesson && !value.has('track')) value.set('track', track)
      if (next.lesson === null) value.delete('lesson')
      else if (next.lesson) value.set('lesson', next.lesson)
      return value
    })
    setQuery('')
  }

  async function save(lessonId: string | null, readCompleted: boolean | null, answers: number[] | null) {
    if (!progress || state !== 'ready' || saving) return false
    const request = new AbortController()
    controller.current = request
    setSaving(true)
    setMessage('')
    try {
      const result = await saveLearningProgress({ expected_version: progress.version,
        curriculum_version: learningCatalog.version, selected_track: track, lesson_id: lessonId,
        read_completed: readCompleted, answers }, request.signal)
      if (request.signal.aborted) return false
      setProgress(result)
      setMessage('saved')
      return true
    } catch (error) {
      if (!request.signal.aborted) {
        const status = (error as { response?: { status?: number } }).response?.status
        setMessage(status === 409 ? 'conflict' : 'saveUnknown')
        setProgress(null)
        setState('error')
      }
      return false
    } finally {
      if (!request.signal.aborted) setSaving(false)
    }
  }

  return <div className="space-y-5">
    <section className="overflow-hidden rounded-2xl bg-gradient-to-br from-[#062a55] to-[#087a97] p-6 text-white sm:p-8" aria-labelledby="learning-title">
      <p className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[#ffe18a]"><GraduationCap size={19} aria-hidden="true" />{t('eyebrow')}</p>
      <h2 id="learning-title" className="text-2xl font-bold leading-tight sm:text-3xl">{t('title')}</h2>
      <p className="mt-3 max-w-3xl text-sm leading-relaxed text-white/90">{t('intro')}</p>
      <div className="mt-5 flex flex-wrap gap-2 text-xs font-semibold">
        <span className="rounded-full border border-white/30 px-3 py-1.5">{t('classCount', { count: trackModules.length })}</span>
        <span className="rounded-full border border-white/30 px-3 py-1.5">{t('termCount', { count: learningCatalog.glossary.length })}</span>
        <span className="rounded-full border border-white/30 px-3 py-1.5">{t('bilingual')}</span>
      </div>
    </section>

    <nav aria-label={t('sections')} className="flex flex-wrap gap-2">
      {sections.map(item => <button key={item} type="button" aria-current={section === item ? 'page' : undefined}
        onClick={() => navigate({ section: item, lesson: null })} className={section === item ? primaryStyle : buttonStyle}>{t(`section.${item}`)}</button>)}
    </nav>

    <div className="rounded-xl border border-line bg-white px-4 py-3 text-sm" aria-live="polite">
      {state === 'loading' ? <p role="status">{t('loadingProgress')}</p> : null}
      {state === 'ready' ? <p className="text-ink2">{t('progressReady')} {message === 'saved' ? <strong className="text-green-800">{t('saved')}</strong> : null}</p> : null}
      {state === 'error' ? <div className="flex flex-wrap items-center justify-between gap-3">
        <p role="alert" className="max-w-3xl text-ink2">{t(message === 'conflict' ? 'conflict' : message === 'saveUnknown' ? 'saveUnknown' : 'progressError')}</p>
        <button type="button" onClick={() => { setSaving(false); setRetry(value => value + 1) }} className={buttonStyle}>{t('reloadProgress')}</button>
      </div> : null}
    </div>

    {!lesson && section !== 'glossary' && <div className="flex flex-wrap gap-2" role="group" aria-label={t('track')}>
      {['buyer', 'seller', 'realtor'].map(item => <button key={item} type="button" aria-pressed={track === item}
        className={track === item ? primaryStyle : buttonStyle} onClick={() => navigate({ track: item, section: 'courses', lesson: null })}>
        {t('tracks.' + item)}
      </button>)}
    </div>}
    {section === 'library' ? library : null}
    {section === 'courses' ? lesson ? <LessonReader key={lesson.id} lesson={lesson} saved={progress?.lessons[lesson.id]}
      ready={state === 'ready' && !saving} saving={saving} onBack={() => navigate({ lesson: null })}
      onSave={(read, answers) => save(lesson.id, read, answers)} /> : <>
      {requestedLesson ? <p role="status" className="rounded-xl border border-line bg-white p-4 text-sm">{t('lessonMissing')}</p> : null}
      <section className="rounded-2xl border border-line bg-white p-5" aria-labelledby="learning-path-title">
        <h3 id="learning-path-title" className="text-lg font-bold text-ink">{t('choosePath')}</h3>
        <p className="mt-2 text-sm text-ink2">{t('pathIntro')}</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div><label htmlFor="learning-track" className="mb-1 block text-sm font-semibold">{t('track')}</label>
            <select id="learning-track" value={track} onChange={event => navigate({ track: event.target.value })} className={inputStyle}>
              {learningTracks.map(item => <option key={item} value={item}>{t(`tracks.${item}`)}</option>)}
            </select></div>
          <div><label htmlFor="learning-course-search" className="mb-1 block text-sm font-semibold">{t('searchClasses')}</label>
            <input id="learning-course-search" type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder={t('coursePlaceholder')} className={inputStyle} /></div>
        </div>
        {state === 'ready' ? <div className="mt-4">
          <p className="text-sm font-semibold">{t('completedCount', { complete: completed, total: trackModules.length })}</p>
          <progress aria-label={t('pathProgress')} value={completed} max={Math.max(trackModules.length, 1)} className="mt-2 h-2 w-full accent-[#087a97]" />
        </div> : null}
        <p className="mt-3 text-xs text-ink2">{t('reviewed', { date: learningCatalog.reviewedAt })}</p>
      </section>
      <p role="status" className="text-sm text-ink2">{t('results', { count: modules.length })}</p>
      {!modules.length ? <p className="rounded-xl border border-line p-5 text-sm">{t('noClasses')}</p> : null}
      <div className="grid gap-4 xl:grid-cols-2">{modules.map((module, index) => <article key={module.id} className="flex flex-col rounded-2xl border border-line bg-white p-5">
        <div className="flex items-center justify-between gap-3"><span className="text-xs font-bold uppercase tracking-wide text-sea">{t(module.kind === 'guide' ? 'roleGuide' : module.level === 'applied' ? 'appliedWorkshop' : 'coreClass')}</span>
          {progress?.lessons[module.id]?.complete ? <span className="flex items-center gap-1 text-xs font-semibold text-green-800"><CheckCircle2 size={15} aria-hidden="true" />{t('complete')}</span> : null}</div>
        <h3 className="mt-3 text-lg font-bold text-ink">{index + 1}. {localize(module.title, i18n.language)}</h3>
        <p className="mt-2 flex-1 text-sm leading-relaxed text-ink2">{localize(module.summary, i18n.language)}</p>
        <p className="my-4 flex items-center gap-2 text-xs text-ink2"><Clock3 size={14} aria-hidden="true" />{t('minutes', { count: module.minutes })} · {t('questionCount', { count: module.quiz.length })}</p>
        <button type="button" onClick={() => navigate({ lesson: module.id })} className={buttonStyle}>{t(progress?.lessons[module.id] ? 'continueClass' : 'startClass')} →</button>
      </article>)}</div>
    </> : null}

    {section === 'glossary' ? <section className="space-y-4" aria-labelledby="learning-glossary-title">
      <div className="rounded-2xl border border-line bg-white p-5">
        <h3 id="learning-glossary-title" className="text-xl font-bold">{t('glossaryTitle')}</h3>
        <p className="mt-2 text-sm text-ink2">{t('glossaryIntro')}</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div><label htmlFor="learning-term-search" className="mb-1 block text-sm font-semibold">{t('searchTerms')}</label>
            <input id="learning-term-search" type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder={t('termPlaceholder')} className={inputStyle} /></div>
          <div><label htmlFor="learning-term-category" className="mb-1 block text-sm font-semibold">{t('category')}</label>
            <select id="learning-term-category" value={category} onChange={event => setCategory(event.target.value)} className={inputStyle}>
              <option value="">{t('allCategories')}</option>
              {[...new Set(learningCatalog.glossary.map(term => term.category))].map(item => <option key={item} value={item}>{t(`categories.${item}`)}</option>)}
            </select></div>
        </div>
        <p role="status" className="mt-3 text-sm text-ink2">{t('glossaryResults', { count: terms.length })}</p>
      </div>
      {!terms.length ? <p className="rounded-xl border border-line p-5 text-sm">{t('noTerms')}</p> : null}
      <dl className="grid gap-3 lg:grid-cols-2">{terms.slice(0, termLimit).map(term => <div key={term.id} className="rounded-2xl border border-line bg-white p-5">
        <dt className="font-bold text-ink">{localize(term.term, i18n.language)}<span className="mt-1 block text-sm font-normal text-sea" lang={i18n.language.startsWith('es') ? 'en' : 'es'}>{i18n.language.startsWith('es') ? term.term.en : term.term.es}</span></dt>
        <dd className="mt-3 text-sm leading-relaxed text-ink2">{localize(term.definition, i18n.language)}<p className="mt-3 rounded-lg bg-[#f1f7fb] p-3"><strong>{t('example')} </strong>{localize(term.example, i18n.language)}</p>
          {term.sourceIds.length ? <details className="mt-3"><summary className="cursor-pointer text-xs font-semibold text-sea">{t('sources')}</summary><Sources ids={term.sourceIds} /></details> : null}</dd>
      </div>)}</dl>
      {terms.length > termLimit ? <button type="button" onClick={() => setTermLimit(value => value + 24)} className={buttonStyle}>{t('loadMore')}</button> : null}
    </section> : null}

    {section === 'progress' ? <section className="rounded-2xl border border-line bg-white p-5" aria-labelledby="learning-progress-title">
      <h3 id="learning-progress-title" className="text-xl font-bold">{t('myLearning')}</h3>
      <p className="mt-2 text-sm text-ink2">{t('completionRule')}</p>
      <p className="mt-2 text-sm text-ink2">{t('internalRecord')}</p>
      {state === 'ready' && progress ? <>
        <p className="mt-4 font-semibold">{t('completedCount', { complete: completed, total: trackModules.length })}</p>
        {!trackModules.some(module => progress.lessons[module.id]) ? <p className="mt-4 text-sm text-ink2">{t('noProgress')}</p> : null}
        <ul className="mt-4 space-y-3">{trackModules.filter(module => progress.lessons[module.id]).map(module => {
          const saved = progress.lessons[module.id]
          return <li key={module.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line p-4">
            <div><h4 className="font-semibold">{localize(module.title, i18n.language)}</h4><p className="mt-1 text-sm text-ink2">{t(saved.complete ? 'complete' : 'inProgress')} · {t('bestScore', { score: saved.best_score ?? '—', total: 3 })}</p></div>
            <button type="button" onClick={() => navigate({ section: 'courses', lesson: module.id })} className={buttonStyle}>{t('continueClass')}</button>
          </li>
        })}</ul>
        {progress.updated_at ? <p className="mt-4 text-xs text-ink2">{t('lastSaved', { date: new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(progress.updated_at)) })}</p> : null}
      </> : null}
    </section> : null}
    <p className="text-xs leading-relaxed text-ink2">{t('educationNote')}</p>
  </div>
}

function Sources({ ids }: { ids: string[] }) {
  const { t, i18n } = useTranslation('learning')
  return <ul className="mt-3 space-y-2">{ids.map(id => learningCatalog.sources.find(source => source.id === id)).filter(source => !!source).map(source => <li key={source.id}>
    <a href={source.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sm font-semibold text-sea underline decoration-sea/30 underline-offset-2 break-words">{typeof source.title === 'string' ? source.title : localize(source.title, i18n.language)}<ExternalLink size={12} className="shrink-0" aria-hidden="true" /></a>
    <p className="mt-0.5 text-xs text-ink2">{source.authority} · {t('reviewed', { date: source.verifiedAt })}</p>
  </li>)}</ul>
}

function LessonReader({ lesson, saved, ready, saving, onBack, onSave }: {
  lesson: LearningModule; saved?: LessonProgress; ready: boolean; saving: boolean; onBack: () => void
  onSave: (read: boolean, answers: number[] | null) => Promise<boolean>
}) {
  const { t, i18n } = useTranslation('learning')
  const [answers, setAnswers] = useState<(number | null)[]>(saved?.last_answers ?? lesson.quiz.map(() => null))
  const [read, setRead] = useState(saved?.read_completed ?? false)
  const [reviewed, setReviewed] = useState(false)
  const [dirty, setDirty] = useState(false)
  const [copyMessage, setCopyMessage] = useState('')
  const heading = useRef<HTMLHeadingElement | null>(null)
  useEffect(() => { heading.current?.focus() }, [lesson.id])
  useEffect(() => { if (!dirty) { setRead(saved?.read_completed ?? false); setAnswers(saved?.last_answers ?? lesson.quiz.map(() => null)) } }, [saved, dirty, lesson])
  const answeredAll = answers.every(answer => answer !== null)
  const score = lesson.quiz.filter((question, index) => answers[index] === question.correctIndex).length
  const hasSaveChanges = read !== (saved?.read_completed ?? false) || reviewed && (JSON.stringify(answers) !== JSON.stringify(saved?.last_answers ?? null))
  async function copyLink() {
    const url = new URL('/resources', window.location.origin)
    url.searchParams.set('lesson', lesson.id)
    try { await navigator.clipboard.writeText(url.toString()); setCopyMessage('linkCopied') } catch { setCopyMessage('copyFailed') }
  }
  return <article className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-2"><button type="button" onClick={onBack} className={buttonStyle}><ArrowLeft size={15} aria-hidden="true" className="mr-1 inline" />{t('backToClasses')}</button>
      <button type="button" onClick={() => void copyLink()} className={buttonStyle}>{t('copyLessonLink')}</button></div>
    {copyMessage ? <p role="status" className="text-sm text-ink2">{t(copyMessage)}</p> : null}
    <section className="rounded-2xl border border-line bg-white p-5 sm:p-7" aria-labelledby="learning-lesson-heading">
      <p className="text-xs font-bold uppercase tracking-wide text-sea">{t(lesson.kind === 'guide' ? 'roleGuide' : lesson.level === 'applied' ? 'appliedWorkshop' : 'coreClass')} · {t('minutes', { count: lesson.minutes })}</p>
      <h3 ref={heading} tabIndex={-1} id="learning-lesson-heading" className="mt-3 text-2xl font-bold text-ink focus-visible:outline-coral">{localize(lesson.title, i18n.language)}</h3>
      <p className="mt-3 text-sm leading-relaxed text-ink2">{localize(lesson.summary, i18n.language)}</p>
      <div className="mt-5 rounded-xl bg-[#f1f7fb] p-4"><h4 className="font-bold text-ink">{t('objective')}</h4><p className="mt-2 text-sm leading-relaxed text-ink2">{localize(lesson.objective, i18n.language)}</p></div>
      <h4 className="mt-6 text-lg font-bold">{t('lessonContent')}</h4>
      <ol className="mt-4 list-decimal space-y-4 pl-5 text-sm leading-relaxed text-ink2">{lesson.learningPoints.map((point, index) => <li key={index} className="pl-1">{localize(point, i18n.language)}</li>)}</ol>
      {lesson.scenario ? <section className="mt-6 rounded-xl border border-sea/25 bg-[#f1f7fb] p-4 sm:p-5" aria-labelledby="learning-scenario-heading">
        <h4 id="learning-scenario-heading" className="text-lg font-bold text-ink">{t('scenarioTitle')}</h4>
        <p className="mt-3 text-sm leading-relaxed text-ink2">{localize(lesson.scenario.situation, i18n.language)}</p>
        <p className="mt-3 text-sm font-semibold leading-relaxed text-ink">{localize(lesson.scenario.task, i18n.language)}</p>
        <p className="mt-2 text-xs leading-relaxed text-ink2">{t('scenarioIntro')}</p>
        <details className="mt-4 rounded-lg border border-line bg-white p-3">
          <summary className="cursor-pointer text-sm font-semibold text-sea focus-visible:outline-coral">{t('scenarioModelAnswer')}</summary>
          <p className="mt-3 text-sm leading-relaxed text-ink2">{localize(lesson.scenario.modelAnswer, i18n.language)}</p>
        </details>
      </section> : null}
      <h4 className="mt-6 text-lg font-bold">{t('practicalChecklist')}</h4>
      <ul className="mt-3 space-y-3">{lesson.checklist.map((item, index) => <li key={index} className="flex gap-2 rounded-xl border border-line p-3 text-sm leading-relaxed text-ink2"><CheckCircle2 size={17} className="mt-0.5 shrink-0 text-sea" aria-hidden="true" />{localize(item, i18n.language)}</li>)}</ul>
      {lesson.sourceIds.length ? <div className="mt-6 border-t border-line pt-5"><h4 className="font-bold">{t('sources')}</h4><Sources ids={lesson.sourceIds} /></div> : null}
    </section>
    <section className="rounded-2xl border border-line bg-white p-5 sm:p-7" aria-labelledby="learning-quiz-heading">
      <h4 id="learning-quiz-heading" className="text-xl font-bold">{t('practiceQuiz')}</h4>
      <p className="mt-2 text-sm text-ink2">{t('quizIntro')}</p>
      <div className="mt-5 space-y-6">{lesson.quiz.map((question, index) => <fieldset key={question.id} disabled={saving}>
        <legend className="mb-3 text-sm font-bold text-ink">{index + 1}. {localize(question.question, i18n.language)}</legend>
        <div className="space-y-2">{question.options.map((option, optionIndex) => <label key={optionIndex} className="flex cursor-pointer items-start gap-3 rounded-xl border border-line p-3 text-sm leading-relaxed text-ink2">
          <input type="radio" name={`learning-${lesson.id}-${question.id}`} checked={answers[index] === optionIndex} className="mt-1 shrink-0 accent-[#087a97]"
            onChange={() => { setAnswers(previous => previous.map((answer, answerIndex) => answerIndex === index ? optionIndex : answer)); setReviewed(false); setDirty(true) }} />
          {localize(option, i18n.language)}
        </label>)}</div>
        {reviewed ? <div className={`mt-3 rounded-xl p-3 text-sm leading-relaxed ${answers[index] === question.correctIndex ? 'bg-green-50 text-green-900' : 'bg-amber-50 text-amber-950'}`}>
          <p className="font-semibold">{t(answers[index] === question.correctIndex ? 'correct' : 'reviewAnswer')}</p>
          <p className="mt-1">{localize(question.explanation, i18n.language)}</p>
        </div> : null}
      </fieldset>)}</div>
      <button type="button" disabled={!answeredAll || saving} onClick={() => setReviewed(true)} className={`${buttonStyle} mt-5`}>{t('checkAnswers')}</button>
      {reviewed ? <p role="status" className="mt-3 text-sm font-semibold">{t('quizScore', { score, total: lesson.quiz.length })} {t(score >= 2 ? 'practicePassed' : 'practiceReview')}</p> : null}
      <div className="mt-6 border-t border-line pt-5">
        <label className="flex cursor-pointer items-start gap-3 text-sm leading-relaxed"><input type="checkbox" checked={read} disabled={saving} onChange={event => { setRead(event.target.checked); setDirty(true) }} className="mt-1 shrink-0 accent-[#087a97]" />{t('readConfirmation')}</label>
        <p className="mt-3 text-xs leading-relaxed text-ink2">{t('completionRule')}</p>
        <button type="button" disabled={!ready || !hasSaveChanges} onClick={() => void onSave(read, reviewed && answeredAll ? answers as number[] : null).then(ok => { if (ok) setDirty(false) })} className={`${primaryStyle} mt-4`}>{t(saving ? 'saving' : 'saveProgress')}</button>
        {saved ? <p className="mt-3 text-sm text-ink2">{t('bestScore', { score: saved.best_score ?? '—', total: 3 })} · {t(saved.complete ? 'complete' : 'inProgress')}</p> : null}
      </div>
    </section>
  </article>
}
