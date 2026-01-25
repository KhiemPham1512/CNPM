import { apiClient } from './apiClient'

export type ChatbotHistoryItem = {
  role: 'user' | 'model'
  text: string
}

type ChatbotResponse = {
  text: string
}

class ChatbotService {
  async sendChat(history: ChatbotHistoryItem[]): Promise<string> {
    const resp = await apiClient.post<ChatbotResponse>('/chatbot/chat', { history })
    return resp.data?.text || ''
  }
}

export const chatbotService = new ChatbotService()

