import { apiClient } from './apiClient';
import type { ApiResponse } from '../types';

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export async function sendChatMessage(messages: ChatMessage[]): Promise<string> {
  const { data } = await apiClient.post<ApiResponse<{ reply: string }>>('/chat', { messages });
  return data.data.reply;
}
