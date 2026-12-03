// src/components/search/SearchBar/SearchBar.jsx
import React, { useState } from "react";
import { Search, Sparkles } from "lucide-react";
// Import the CSS Module
import styles from "./SearchBar.module.css"; 

export default function SearchBar({ onSearch, isSearching }) {
  const [query, setQuery] = useState("");

  const handleSubmit = (e) => {
    e.preventDefault();
    if (query.trim()) {
      onSearch(query);
    }
  };

  // Determine the state-based class for the button
  const buttonClasses = isSearching ? 
    `${styles.searchButton} ${styles.isSearching}` : 
    styles.searchButton;

  return (
    <form onSubmit={handleSubmit} className={styles.formContainer}>
      <div className={styles.inputWrapper}>
        <Search className={styles.searchIcon} />
        <input
          type="text" // Use a native input for full CSS control
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Ask anything... e.g., 'Show me tweets about AI' or 'Find photos from last week'"
          className={styles.searchInput}
          disabled={isSearching}
        />
        <button
          type="submit"
          disabled={isSearching || !query.trim()}
          className={buttonClasses}
        >
          {isSearching ? (
            <>
              <Sparkles className={styles.sparkleIconSpin} />
              Searching...
            </>
          ) : (
            <>
              <Sparkles className={styles.sparkleIcon} />
              Search
            </>
          )}
        </button>
      </div>
    </form>
  );
}