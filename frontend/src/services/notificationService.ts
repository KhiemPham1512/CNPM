import { Notification } from '../types'
import { apiClient } from './apiClient'

type BackendNotification = {
  noti_id: number
  user_id: number
  type: string
  title: string
  body: string
  ref_entity?: string | null
  ref_id?: string | null
  is_read: boolean
  created_at: string
}

function mapBackendType(_type: string): Notification['type'] {
  // Backend currently uses types like "WORKFLOW". Keep UI stable.
  return 'info'
}

function mapNotification(n: BackendNotification): Notification {
  return {
    id: n.noti_id,
    userId: n.user_id,
    title: n.title,
    content: n.body,
    type: mapBackendType(n.type),
    read: n.is_read,
    createdAt: n.created_at,
  }
}

class NotificationService {
  async list(userId?: number): Promise<Notification[]> {
    // Backend is user-scoped (JWT). userId kept for backward compatibility.
    void userId
    try {
      const resp = await apiClient.get<BackendNotification[]>(
        '/notifications?limit=200&offset=0'
      )
      const rows = (resp.data || []).map(mapNotification)
      return rows.sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      )
    } catch (e) {
      console.error('[notificationService] list failed:', e)
      return []
    }
  }

  async markAsRead(id: number): Promise<void> {
    try {
      await apiClient.post('/notifications/read', { noti_ids: [id] })
    } catch (e) {
      console.error('[notificationService] markAsRead failed:', e)
    }
  }

  async markAllAsRead(userId?: number): Promise<void> {
    void userId
    try {
      const current = await this.list()
      const unreadIds = current.filter(n => !n.read).map(n => n.id)
      if (unreadIds.length === 0) return
      await apiClient.post('/notifications/read', { noti_ids: unreadIds })
    } catch (e) {
      console.error('[notificationService] markAllAsRead failed:', e)
    }
  }

  async getUnreadCount(userId?: number): Promise<number> {
    void userId
    try {
      const resp = await apiClient.get<BackendNotification[]>(
        '/notifications?unread_only=true&limit=200&offset=0'
      )
      return (resp.data || []).length
    } catch (e) {
      console.error('[notificationService] getUnreadCount failed:', e)
      return 0
    }
  }
}

export const notificationService = new NotificationService()
