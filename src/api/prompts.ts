import { apiRequest } from './client'

export type PromptItem = {
  id: string
  type: string
  prompt: string | null // null until a prompt is written
  created_at: string | null
  updated_at: string | null
}

export function listPrompts() {
  return apiRequest<PromptItem[]>('/api/v1/prompts', { method: 'GET' })
}

export function savePrompt(type: string, prompt: string) {
  return apiRequest<PromptItem>(`/api/v1/prompts/${type}`, {
    method: 'PUT',
    body: JSON.stringify({ prompt }),
  })
}
