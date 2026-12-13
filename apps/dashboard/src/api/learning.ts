import client from './axios'
import { learningCatalog } from '../data/learning'

export type LessonProgress = {
  read_completed: boolean; best_score: number | null; last_score: number | null
  last_answers: number[] | null; attempts: number; complete: boolean
}
export type LearningProgress = {
  version: number; curriculum_version: string; selected_track: string
  lessons: Record<string, LessonProgress>; updated_at: string | null
}
export type SaveLearningProgress = {
  expected_version: number; curriculum_version: string; selected_track: string
  lesson_id: string | null; read_completed: boolean | null; answers: number[] | null
}
function checked(value: unknown): LearningProgress {
  if (!value || typeof value !== 'object') throw new Error('Invalid learning progress')
  const data = value as LearningProgress
  if (!Number.isSafeInteger(data.version) || data.version < 0 || data.curriculum_version !== learningCatalog.version
    || !['all', 'admin', 'realtor', 'buyer', 'seller', 'investor', 'renter', 'landlord', 'property_manager', 'professional'].includes(data.selected_track)
    || !data.lessons || typeof data.lessons !== 'object' || Array.isArray(data.lessons)
    || !(data.updated_at === null || typeof data.updated_at === 'string' && Number.isFinite(Date.parse(data.updated_at)))) throw new Error('Invalid learning progress')
  for (const [id, item] of Object.entries(data.lessons)) {
    const module = learningCatalog.modules.find(value => value.id === id)
    if (!module || !item || typeof item.read_completed !== 'boolean' || typeof item.complete !== 'boolean'
      || !Number.isSafeInteger(item.attempts) || item.attempts < 0
      || ![item.best_score, item.last_score].every(score => score === null || Number.isSafeInteger(score) && score >= 0 && score <= 3)
      || !(item.last_answers === null || Array.isArray(item.last_answers) && item.last_answers.length === 3
        && item.last_answers.every((answer, index) => Number.isSafeInteger(answer) && answer >= 0 && answer < module.quiz[index].options.length))
      || item.complete !== (item.read_completed && (item.best_score ?? 0) >= 2)) throw new Error('Invalid learning progress')
  }
  return data
}
export async function getLearningProgress(signal?: AbortSignal) {
  return checked((await client.get('/learning/progress', { signal, timeout: 20000 })).data)
}
export async function saveLearningProgress(data: SaveLearningProgress, signal?: AbortSignal) {
  return checked((await client.put('/learning/progress', data, { signal, timeout: 20000 })).data)
}
