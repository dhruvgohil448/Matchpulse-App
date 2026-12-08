import { useEffect, useRef } from 'react';

/** Lock page scrolling and keep mobile sheets aligned with the visible keyboard viewport. */
export function useModalEnvironment(open: boolean, onClose: () => void) {
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return;

    const root = document.documentElement;
    const body = document.body;
    const previousRootOverflow = root.style.overflow;
    const previousRootOverscroll = root.style.overscrollBehavior;
    const previousBodyOverflow = body.style.overflow;
    const previousBodyOverscroll = body.style.overscrollBehavior;
    const previousHeight = root.style.getPropertyValue('--mp-visual-viewport-height');
    const previousOffset = root.style.getPropertyValue('--mp-visual-viewport-offset-top');
    const visualViewport = window.visualViewport;

    root.style.overflow = 'hidden';
    root.style.overscrollBehavior = 'none';
    body.style.overflow = 'hidden';
    body.style.overscrollBehavior = 'none';

    const syncViewport = () => {
      root.style.setProperty('--mp-visual-viewport-height', `${visualViewport?.height ?? window.innerHeight}px`);
      root.style.setProperty('--mp-visual-viewport-offset-top', `${visualViewport?.offsetTop ?? 0}px`);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCloseRef.current();
    };

    syncViewport();
    window.addEventListener('resize', syncViewport);
    window.addEventListener('orientationchange', syncViewport);
    visualViewport?.addEventListener('resize', syncViewport);
    visualViewport?.addEventListener('scroll', syncViewport);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('resize', syncViewport);
      window.removeEventListener('orientationchange', syncViewport);
      visualViewport?.removeEventListener('resize', syncViewport);
      visualViewport?.removeEventListener('scroll', syncViewport);
      document.removeEventListener('keydown', handleKeyDown);
      root.style.overflow = previousRootOverflow;
      root.style.overscrollBehavior = previousRootOverscroll;
      body.style.overflow = previousBodyOverflow;
      body.style.overscrollBehavior = previousBodyOverscroll;
      if (previousHeight) root.style.setProperty('--mp-visual-viewport-height', previousHeight);
      else root.style.removeProperty('--mp-visual-viewport-height');
      if (previousOffset) root.style.setProperty('--mp-visual-viewport-offset-top', previousOffset);
      else root.style.removeProperty('--mp-visual-viewport-offset-top');
    };
  }, [open]);
}
