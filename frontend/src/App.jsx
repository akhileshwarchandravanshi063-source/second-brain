// src/App.jsx
import React from 'react';
import { BrowserRouter, Routes, Route, Link } from 'react-router-dom';
import Dashboard from './Pages/Dashboard';
import AddContent from './Pages/AddContent';
import ItemDetail from './Pages/ItemDetail';
import styles from './App.module.css'; // Import App CSS Module

export default function App() {
  return (
    <BrowserRouter>
      {/* Test Navigation (Styles moved to CSS Module) */}
      <nav className={styles.navBar}>
        <Link to="/">Dashboard</Link>
        <Link to="/add">Add Content</Link>
      </nav>
      
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/add" element={<AddContent />} />
        {/* FIXED Route: Changed from '/item/:id' to '/detail' to match URLSearchParams logic */}
        <Route path="/detail" element={<ItemDetail />} />
      </Routes>
    </BrowserRouter>
  );
}