/**
 * Feature 1 — WebSocket context for real-time dashboard updates.
 * Provides live monitoring data to any component that subscribes.
 */
import { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react'
import { useAuth } from './AuthContext'

const WebSocketContext = createContext(null)

export function WebSocketProvider({ children }) {
  const { user } = useAuth()
  const wsRef = useRef(null)
  const [connected, setConnected] = useState(false)
  const [lastUpdate, setLastUpdate] = useState(null)
  const listenersRef = useRef([])
  const reconnectTimer = useRef(null)

  const subscribe = useCallback((fn) => {
    listenersRef.current.push(fn)
    return () => {
      listenersRef.current = listenersRef.current.filter(f => f !== fn)
    }
  }, [])

  const connect = useCallback(() => {
    if (!user) return
    const protocol = window.location.protocol === 'https:' ? 'wss' : 'ws'
    const url = `${protocol}://${window.location.host}/ws/dashboard`
    
    try {
      const ws = new WebSocket(url)
      wsRef.current = ws

      ws.onopen = () => {
        setConnected(true)
        // Keep-alive ping every 25s
        const ping = setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) ws.send('ping')
        }, 25000)
        ws._pingInterval = ping
      }

      ws.onmessage = (event) => {
        if (event.data === 'pong') return
        try {
          const msg = JSON.parse(event.data)
          setLastUpdate(new Date())
          listenersRef.current.forEach(fn => fn(msg))
        } catch {}
      }

      ws.onclose = () => {
        setConnected(false)
        clearInterval(ws._pingInterval)
        // Reconnect after 5s
        reconnectTimer.current = setTimeout(connect, 5000)
      }

      ws.onerror = () => {
        ws.close()
      }
    } catch {}
  }, [user])

  useEffect(() => {
    if (user) connect()
    return () => {
      clearTimeout(reconnectTimer.current)
      wsRef.current?.close()
    }
  }, [user, connect])

  return (
    <WebSocketContext.Provider value={{ connected, lastUpdate, subscribe }}>
      {children}
    </WebSocketContext.Provider>
  )
}

export const useWebSocket = () => useContext(WebSocketContext)
