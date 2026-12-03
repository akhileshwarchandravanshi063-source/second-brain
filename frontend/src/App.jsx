// src/App.jsx
import React, { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { LogOut } from 'lucide-react';
import { vaultApi, UNAUTHORIZED_EVENT } from './api/vaultApi';
import Dashboard from './Pages/Dashboard';
import AddContent from './Pages/AddContent';
import ItemDetail from './Pages/ItemDetail';
import Login from './Pages/Login';
import styles from './App.module.css';

export default function App() {
  const queryClient = useQueryClient();

  // { authRequired, authenticated }. If the server can't be reached, fall
  // through to the app so its own error messages explain what's wrong.
  const { data: session, isLoading } = useQuery({
    queryKey: ['session'],
    queryFn: vaultApi.session,
    retry: false,
    staleTime: Infinity,
  });

  // Any 401 from the API (expired or revoked session) brings back the sign-in screen.
  useEffect(() => {
    const onUnauthorized = () =>
      queryClient.setQueryData(['session'], (s) => ({ authRequired: true, ...s, authenticated: false }));
    window.addEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
  }, [queryClient]);

  if (isLoading) return null;

  if (session?.authRequired && !session.authenticated) {
    return (
      <Login
        onSignedIn={() => {
          queryClient.removeQueries({ predicate: (q) => q.queryKey[0] !== 'session' });
          queryClient.setQueryData(['session'], { authRequired: true, authenticated: true });
        }}
      />
    );
  }

  const signOut = async () => {
    await vaultApi.logout().catch(() => {});
    // Switch to the sign-in screen first, then drop cached vault data from memory.
    // (Clearing the whole cache would also detach the session query this screen watches.)
    queryClient.setQueryData(['session'], { authRequired: true, authenticated: false });
    queryClient.removeQueries({ predicate: (q) => q.queryKey[0] !== 'session' });
  };

  return (
    <BrowserRouter>
      <nav className={styles.navBar}>
        <Link to="/">Dashboard</Link>
        <Link to="/add">Add Content</Link>
        {session?.authRequired && (
          <button type="button" onClick={signOut} className={styles.signOut}>
            <LogOut className={styles.signOutIcon} />
            Sign out
          </button>
        )}
      </nav>

      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/add" element={<AddContent />} />
        <Route path="/detail" element={<ItemDetail />} />
      </Routes>
    </BrowserRouter>
  );
}
