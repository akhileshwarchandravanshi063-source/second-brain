// src/components/ui/Badge.jsx
import React from 'react';
import styles from './Badge.module.css'; // <-- Import the styles

export function Badge({ children, className = '', variant = 'secondary' }) {
  // 1. Set the base style class
  let variantClass = styles.badge; 
  
  // 2. Add the variant specific class
  if (variant === 'secondary') {
    variantClass += ` ${styles.secondary}`;
  } else if (variant === 'default') {
    variantClass += ` ${styles.default}`;
  }

  // Combine the internal classes with any passed-in classes
  return <span className={`${variantClass} ${className}`}>{children}</span>
}

export default Badge