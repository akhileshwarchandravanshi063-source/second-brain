// src/components/ui/Textarea.jsx
import React from 'react'
import styles from './Textarea.module.css' // <-- Import the styles

export function Textarea({ className = '', ...props }) {
  // Use the base textarea class from the module
  const textareaClasses = `${styles.base} ${className}`;
  
  return <textarea className={textareaClasses} {...props} />
}

export default Textarea