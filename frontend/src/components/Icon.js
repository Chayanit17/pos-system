import React, { useEffect, useRef } from 'react';

export default function Icon({ name, className = 'w-4 h-4' }) {
  const containerRef = useRef(null);

  useEffect(() => {
    if (containerRef.current) {
      containerRef.current.innerHTML = `<i data-lucide="${name}" class="${className}"></i>`;
      if (window.lucide) {
        window.lucide.createIcons({ root: containerRef.current });
      }
    }
  }, [name, className]);

  return <span ref={containerRef} className="inline-flex items-center justify-center flex-shrink-0" />;
}