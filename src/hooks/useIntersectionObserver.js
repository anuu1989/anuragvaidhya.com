import { useEffect, useRef, useState } from 'react';

/**
 * Tracks whether an element is in the viewport.
 * With `triggerOnce`, it flips to true the first time the element intersects and
 * then disconnects: one observer, one extra render, per element.
 * @param {object} options - IntersectionObserver options plus `triggerOnce`
 * @returns {array} [ref, isIntersecting]
 */
export const useIntersectionObserver = (options = {}) => {
  const { threshold = 0.1, root = null, rootMargin = '0px', triggerOnce = false } = options;
  const [isIntersecting, setIsIntersecting] = useState(false);
  const elementRef = useRef(null);

  useEffect(() => {
    const element = elementRef.current;
    if (!element) return;
    if (typeof IntersectionObserver === 'undefined') {
      setIsIntersecting(true);
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (triggerOnce) {
          if (entry.isIntersecting) {
            setIsIntersecting(true);
            observer.disconnect();
          }
        } else {
          setIsIntersecting(entry.isIntersecting);
        }
      },
      { threshold, root, rootMargin }
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [threshold, root, rootMargin, triggerOnce]);

  return [elementRef, isIntersecting];
};
