import React from 'react'
import { BrowserRouter, Navigate, NavLink, Outlet, Route, Routes, useNavigate } from 'react-router-dom'
import { AuthProvider, useAuth } from './AuthContext'
import ProtectedRoute from './components/ProtectedRoute'
import Login from './pages/Login'
import Signup from './pages/Signup'
import Profile from './pages/Profile'
import Perfumes from './pages/Perfumes'

function Navigation() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  return <>
    <header className="topbar">
      <div className="brand">✦ PERFUME <span>TRACKER</span></div>
      {user && <nav>
        <NavLink to="/perfumes">My Perfumes</NavLink>
        <NavLink to="/profile">Profile</NavLink>
        <button className="text-button" onClick={() => { logout(); navigate('/login') }}>Log out</button>
      </nav>}
    </header>
    <main className="container"><Outlet /></main>
    <footer>Personal perfume collection · JWT protected REST API</footer>
  </>
}

function Start() {
  const { user, loading } = useAuth()
  if (loading) return <div className="page-state">Loading…</div>
  return <Navigate to={user ? '/perfumes' : '/login'} replace />
}

export default function App() {
  return <BrowserRouter><AuthProvider><Routes>
    <Route element={<Navigation />}>
      <Route path="/" element={<Start />} />
      <Route path="/login" element={<Login />} />
      <Route path="/signup" element={<Signup />} />
      <Route element={<ProtectedRoute />}>
        <Route path="/profile" element={<Profile />} />
        <Route path="/perfumes" element={<Perfumes />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Route>
  </Routes></AuthProvider></BrowserRouter>
}
