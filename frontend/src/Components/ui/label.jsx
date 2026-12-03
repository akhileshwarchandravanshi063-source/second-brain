// src/components/ui/Label.jsx
import React from 'react'
import styles from './Label.module.css' // <-- Import the styles

export function Label({ children, htmlFor, className = '' }) {
  // Use the base label class from the module
  const labelClasses = `${styles.base} ${className}`;
  
  return (
    <label htmlFor={htmlFor} className={labelClasses}>
      {children}
    </label>
  )
}

export default Label