// src/components/content/FilterBar/FilterBar.jsx
import React from "react";
import { Link as LinkIcon, Twitter, Image, Grid } from "lucide-react";
// Import the CSS Module
import styles from "./FilterBar.module.css"; 

const filters = [
  { id: 'all', label: 'All Content', icon: Grid },
  { id: 'link', label: 'Links', icon: LinkIcon },
  { id: 'tweet', label: 'Tweets', icon: Twitter },
  { id: 'photo', label: 'Photos', icon: Image },
];

export default function FilterBar({ activeFilter, onFilterChange }) {
  return (
    <div className={styles.filterBarContainer}>
      {filters.map((filter) => {
        const Icon = filter.icon;
        
        // Determine the class based on the active state
        const buttonClass = activeFilter === filter.id 
          ? `${styles.filterButton} ${styles.active}` 
          : styles.filterButton;

        return (
          <button
            key={filter.id}
            // Replaced the Button component with a native button for raw CSS control
            className={buttonClass}
            onClick={() => onFilterChange(filter.id)}
          >
            <Icon className={styles.icon} />
            {filter.label}
          </button>
        );
      })}
    </div>
  );
}