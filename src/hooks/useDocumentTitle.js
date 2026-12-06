import { useEffect } from 'react';

// Sets the tab title while the page is mounted and restores the old one after.
export function useDocumentTitle(title) {
  useEffect(() => {
    const previous = document.title;
    document.title = title;
    return () => {
      document.title = previous;
    };
  }, [title]);
}
