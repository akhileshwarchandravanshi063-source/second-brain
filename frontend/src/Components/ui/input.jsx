// src/components/ui/Input.jsx
import React from 'react'
import styles from './Input.module.css' // <-- Import the styles

export function Input({ className = '', ...props }) {
  // Use the base input class from the module
  const inputClasses = `${styles.base} ${className}`;
  
  return <input className={inputClasses} {...props} />
}

export default Input