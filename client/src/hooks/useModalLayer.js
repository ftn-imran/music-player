import { useEffect, useId, useRef } from 'react';

const layerStack = [];
let savedBodyOverflow = null;
let sharedKeyListenerAttached = false;

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

const getFocusableElements = (container) => {
  if (!container) return [];
  return Array.from(container.querySelectorAll(FOCUSABLE_SELECTOR)).filter(
    (el) => el.offsetParent !== null || el === document.activeElement
  );
};

const handleGlobalKeyDown = (e) => {
  if (layerStack.length === 0) return;
  const topLayer = layerStack[layerStack.length - 1];

  if (e.key === 'Escape') {
    if (topLayer.canEscape?.() !== false) {
      e.preventDefault();
      e.stopPropagation();
      topLayer.onEscape?.();
    }
    return;
  }

  if (e.key === 'Tab' && topLayer.trapFocus && topLayer.containerRef?.current) {
    const focusables = getFocusableElements(topLayer.containerRef.current);
    if (focusables.length === 0) return;

    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    const active = document.activeElement;

    if (!topLayer.containerRef.current.contains(active)) {
      e.preventDefault();
      first.focus();
      return;
    }

    if (e.shiftKey && active === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && active === last) {
      e.preventDefault();
      first.focus();
    }
  }
};

export function hasOpenModalLayer() {
  return layerStack.length > 0;
}

export default function useModalLayer({
  isOpen,
  onEscape,
  canEscape,
  containerRef,
  trapFocus = true,
  lockScroll = true,
}) {
  const id = useId();
  const callbacksRef = useRef({ onEscape, canEscape });
  callbacksRef.current = { onEscape, canEscape };

  useEffect(() => {
    if (!isOpen) return;

    const previouslyFocused = document.activeElement;
    if (lockScroll && layerStack.filter((l) => l.lockScroll).length === 0) {
      savedBodyOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
    }

    const entry = {
      id,
      containerRef,
      trapFocus,
      lockScroll,
      onEscape: () => callbacksRef.current.onEscape?.(),
      canEscape: () =>
        callbacksRef.current.canEscape ? callbacksRef.current.canEscape() : true,
    };

    layerStack.push(entry);

    if (!sharedKeyListenerAttached) {
      window.addEventListener('keydown', handleGlobalKeyDown, true);
      sharedKeyListenerAttached = true;
    }

    // Move focus into the dialog if nothing inside it already has focus
    const focusTimer = setTimeout(() => {
      const container = containerRef?.current;
      if (container && !container.contains(document.activeElement)) {
        const focusables = getFocusableElements(container);
        focusables[0]?.focus?.();
      }
    }, 0);

    return () => {
      clearTimeout(focusTimer);
      const idx = layerStack.findIndex((item) => item.id === id);
      if (idx !== -1) layerStack.splice(idx, 1);

      if (lockScroll && layerStack.filter((l) => l.lockScroll).length === 0) {
        document.body.style.overflow = savedBodyOverflow ?? '';
        savedBodyOverflow = null;
      }

      if (layerStack.length === 0 && sharedKeyListenerAttached) {
        window.removeEventListener('keydown', handleGlobalKeyDown, true);
        sharedKeyListenerAttached = false;
      }

      if (
        previouslyFocused &&
        typeof previouslyFocused.focus === 'function' &&
        previouslyFocused.isConnected
      ) {
        previouslyFocused.focus();
      }
    };
  }, [isOpen, id, containerRef, trapFocus, lockScroll]);
}
