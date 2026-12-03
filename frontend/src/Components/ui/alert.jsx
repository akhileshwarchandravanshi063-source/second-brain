// src/components/ui/Alert.jsx
import React from 'react';
import styles from './Alert.module.css'; // <-- Correctly importing the CSS Module

export function Alert({ children, variant = 'default', className = '' }) {
  // Map the 'variant' prop to a specific CSS class name from the module
  let variantClass;
  if (variant === 'destructive') {
    variantClass = styles.destructive;
  } else {
    // 'default' variant
    variantClass = styles.default;
  }
  
  // Combine all necessary classes
  const alertClasses = `${styles.alert} ${variantClass} ${className}`;

  return <div className={alertClasses}>{children}</div>
}

export function AlertDescription({ children }) {
  // Uses a standard class for its role
  return <div className={styles.description}>{children}</div>
}

export default Alert;