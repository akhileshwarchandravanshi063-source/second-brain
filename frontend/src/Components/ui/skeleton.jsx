// src/components/ui/Skeleton.jsx
import React from 'react'
import styles from './Skeleton.module.css' // <-- Import the styles

export function Skeleton({ className = '' }) {
  // Combine the animation, background, and shape classes from the module
  const skeletonClasses = `${styles.base} ${className}`;
  
  return <div className={skeletonClasses} />
}

export default Skeleton