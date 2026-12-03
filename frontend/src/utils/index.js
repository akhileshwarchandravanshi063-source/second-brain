// src/utils/index.js

/**
 * Generates a consistent URL path based on a predefined page name.
 * Handles cases where additional query parameters might be appended.
 * * @param {string} name - The name of the page (e.g., 'Dashboard', 'AddContent') 
 * or a URL string containing query params for dynamic routes (e.g., 'ItemDetail?type=link&id=1').
 * @returns {string} The final URL path.
 */
export function createPageUrl(name) {
    // 1. Check for dynamic route pattern (e.g., "ItemDetail?type=link&id=1")
    if (typeof name === 'string' && name.includes('?')) {
      const [baseName, params] = name.split('?');
      
      // Map the base name to a known path, then append params
      let path = '/';
      switch (baseName) {
          case 'Dashboard':
              path = '/';
              break;
          case 'AddContent':
              path = '/add';
              break;
          case 'ItemDetail':
              // The ItemDetail component itself uses window.location.search,
              // so we only need a base path for linking if not using real dynamic routing.
              // For simple search params, we can use the root path.
              path = '/detail'; 
              break;
          default:
              path = '/';
      }
      // Return the base path appended with the query string
      return `${path}?${params}`;
    }
  
    // 2. Check for simple, known page names
    switch (name) {
      case 'Dashboard':
        return '/'
      case 'AddContent':
        return '/add'
      // Added ItemDetail as a simple placeholder path
      case 'ItemDetail': 
          return '/detail'
      // This default case handles unknown names or direct paths passed by mistake.
      default:
        // If an unknown string is passed, default to root to prevent breaking.
        return '/'
    }
  }
  
  // Recommended: Use named export for the function and avoid the default export for the object
  // This keeps imports cleaner across your project (e.g., `import { createPageUrl } from '@/utils'`).
  // Removing the original default export: `export default { createPageUrl }`