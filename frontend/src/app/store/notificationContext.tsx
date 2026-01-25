/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useReducer, useEffect, ReactNode, useCallback } from 'react'
import { Notification } from '../../types'
import { notificationService } from '../../services/notificationService'
import { AuthContext } from './authContext'

interface NotificationState {
  notifications: Notification[]
  unreadCount: number
  loading: boolean
}

type NotificationAction =
  | { type: 'LOAD_START' }
  | { type: 'LOAD_SUCCESS'; payload: Notification[] }
  | { type: 'MARK_READ'; payload: number }
  | { type: 'MARK_ALL_READ' }
  | { type: 'UPDATE_COUNT'; payload: number }

const initialState: NotificationState = {
  notifications: [],
  unreadCount: 0,
  loading: false,
}

function notificationReducer(
  state: NotificationState,
  action: NotificationAction
): NotificationState {
  switch (action.type) {
    case 'LOAD_START':
      return { ...state, loading: true }
    case 'LOAD_SUCCESS':
      return {
        ...state,
        notifications: action.payload,
        unreadCount: action.payload.filter(n => !n.read).length,
        loading: false,
      }
    case 'MARK_READ':
      return {
        ...state,
        notifications: state.notifications.map(n =>
          n.id === action.payload ? { ...n, read: true } : n
        ),
        unreadCount: Math.max(0, state.unreadCount - 1),
      }
    case 'MARK_ALL_READ':
      return {
        ...state,
        notifications: state.notifications.map(n => ({ ...n, read: true })),
        unreadCount: 0,
      }
    case 'UPDATE_COUNT':
      return { ...state, unreadCount: action.payload }
    default:
      return state
  }
}

interface NotificationContextType {
  state: NotificationState
  loadNotifications: () => Promise<void>
  markAsRead: (id: number) => Promise<void>
  markAllAsRead: () => Promise<void>
  refreshCount: () => Promise<void>
}

const NotificationContext = createContext<NotificationContextType | undefined>(undefined)

export function NotificationProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(notificationReducer, initialState)
  const authContext = useContext(AuthContext)
  const authState = authContext?.state || { isAuthenticated: false, user: null, roles: [] }
  const userId = authState.user?.user_id

  const loadNotifications = useCallback(async () => {
    dispatch({ type: 'LOAD_START' })
    try {
      const notifications = await notificationService.list(userId)
      dispatch({ type: 'LOAD_SUCCESS', payload: notifications })
    } catch (err) {
      console.error('Failed to load notifications:', err)
      alert(err instanceof Error ? err.message : 'Failed to load notifications')
      dispatch({ type: 'LOAD_SUCCESS', payload: [] })
    }
  }, [userId])

  const refreshCount = useCallback(async () => {
    try {
      const count = await notificationService.getUnreadCount(userId)
      dispatch({ type: 'UPDATE_COUNT', payload: count })
    } catch (err) {
      console.error('Failed to refresh unread count:', err)
      // Do not alert here (it’s called frequently); keep UX quiet.
      dispatch({ type: 'UPDATE_COUNT', payload: 0 })
    }
  }, [userId])

  useEffect(() => {
    if (authState.isAuthenticated && userId) {
      void loadNotifications()
      void refreshCount()
    }
  }, [authState.isAuthenticated, userId, loadNotifications, refreshCount])

  const markAsRead = async (id: number) => {
    try {
      await notificationService.markAsRead(id)
      dispatch({ type: 'MARK_READ', payload: id })
      void refreshCount()
    } catch (err) {
      console.error('Failed to mark notification as read:', err)
      alert(err instanceof Error ? err.message : 'Failed to mark notification as read')
    }
  }

  const markAllAsRead = async () => {
    try {
      await notificationService.markAllAsRead(userId)
      dispatch({ type: 'MARK_ALL_READ' })
      void refreshCount()
    } catch (err) {
      console.error('Failed to mark all notifications as read:', err)
      alert(err instanceof Error ? err.message : 'Failed to mark all notifications as read')
    }
  }

  return (
    <NotificationContext.Provider
      value={{
        state,
        loadNotifications,
        markAsRead,
        markAllAsRead,
        refreshCount,
      }}
    >
      {children}
    </NotificationContext.Provider>
  )
}

export function useNotifications() {
  const context = useContext(NotificationContext)
  if (context === undefined) {
    throw new Error('useNotifications must be used within a NotificationProvider')
  }
  return context
}
