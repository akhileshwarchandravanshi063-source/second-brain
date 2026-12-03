// src/components/ui/Card.jsx
import React from 'react'
import styles from './Card.module.css' // <-- Import the styles

export function Card({ className = '', children, ...props }) {
  // Use the base card class
  return (
    <div className={`${styles.card} ${className}`} {...props}>
      {children}
    </div>
  )
}

export function CardHeader({ className = '', children }) {
  // Use the header base class
  return <div className={`${styles.cardHeader} ${className}`}>{children}</div>
}

export function CardContent({ className = '', children }) {
  // Use the content base class
  return <div className={`${styles.cardContent} ${className}`}>{children}</div>
}

export function CardTitle({ children, className = '' }) {
  // Use the title base class
  return <h3 className={`${styles.cardTitle} ${className}`}>{children}</h3>
}

export default Card