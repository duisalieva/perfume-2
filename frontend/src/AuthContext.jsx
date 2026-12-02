import React, { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { api, TOKEN_KEY } from './api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  const refreshUser = useCallback(async () => {
    const data = await api('/auth/me')
    setUser(data)
    return data
  }, [])

  useEffect(() => {
    let mounted = true
    if (sessionStorage.getItem(TOKEN_KEY)) {
      api('/auth/me')
        .then((data) => { if (mounted) setUser(data) })
        .catch(() => { if (mounted) setUser(null) })
        .finally(() => { if (mounted) setLoading(false) })
    } else {
      setLoading(false)
    }
    const expired = () => setUser(null)
    window.addEventListener('auth-expired', expired)
    return () => { mounted = false; window.removeEventListener('auth-expired', expired) }
  }, [])

  const login = (token, account) => {
    sessionStorage.setItem(TOKEN_KEY, token)
    setUser(account)
  }
  const logout = () => {
    sessionStorage.removeItem(TOKEN_KEY)
    setUser(null)
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() { return useContext(AuthContext) }
