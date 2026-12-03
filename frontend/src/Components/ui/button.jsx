// src/components/ui/Button.jsx
import React from 'react'
import styles from './Button.module.css' // <-- Import the styles

export function Button({ children, className = '', variant = 'default', size = 'md', ...props }) {
  // Map props to class names from the CSS Module
  let variantClass;
  if (variant === 'default') {
    variantClass = styles.default;
  } else if (variant === 'outline') {
    variantClass = styles.outline;
  } else if (variant === 'ghost') {
    variantClass = styles.ghost;
  } else {
    variantClass = styles.default; // Fallback
  }
  
  // Size can be implemented here if you need different padding/sizing
  let sizeClass = styles.md; 
  if (size === 'sm') {
      sizeClass = styles.sm;
  } 
  // Add other sizes (lg, icon) as needed

  // Combine the base, variant, and any passed-in classes
  const buttonClasses = `${styles.base} ${variantClass} ${sizeClass} ${className}`;
  
  return (
    <button className={buttonClasses} {...props}>
      {children}
    </button>
  )
}

export default Button