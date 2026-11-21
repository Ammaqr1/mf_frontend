import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import {
  fetchMe,
  login as loginRequest,
  signup as signupRequest,
  logout as logoutRequest,
  type User,
} from '../api/auth'


type AuthContextValue = {
  user: User | null
  isLoading: boolean
  login: (email: string, password: string) => Promise<User>
  signup: (name: string, email: string, password: string) => Promise<User>
  logout: () => Promise<void>
  refreshUser: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)


export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  // Check whether an existing session is valid.
  useEffect(() => {
    fetchMe()
      .then(setUser)
      .catch(() => setUser(null))
      .finally(() => setIsLoading(false))
  }, [])

  useEffect(() => {
    const handleSessionExpired = () => {
      setUser(null)
    }
  
    window.addEventListener(
      'auth:session-expired',
      handleSessionExpired,
    )
  
    return () => {
      window.removeEventListener(
        'auth:session-expired',
        handleSessionExpired,
      )
    }
  }, [])



  const login = useCallback(async (email: string, password: string) => {
    const data = await loginRequest(email, password)
    setUser(data)
    return data
  }, [])

  const signup = useCallback(
    async (name: string, email: string, password: string) => {
      await signupRequest(name, email, password)
      // Signup doesn't set session cookies, so log in right after.
      const data = await loginRequest(email, password)
      setUser(data)
      return data
    },
    [],
  )

  const logout = useCallback(async() => {
    try {
      await logoutRequest()
    } finally {
    setUser(null)}
  }, [])

  const refreshUser = useCallback(async () => {
    const profile = await fetchMe()
    setUser(profile)
  }, [])

  const value = useMemo(
    () => ({ user, isLoading, login, signup, logout, refreshUser }),
    [user, isLoading, login, signup, logout, refreshUser],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider')
  }
  return ctx
}
