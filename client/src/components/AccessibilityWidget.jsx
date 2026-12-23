import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { LANGUAGE_META, t } from '../lib/i18n.js';

const STORAGE_KEY = 'herproof_accessibility_preferences';
const ZOOM_STEPS = [0.8, 0.9, 1, 1.1, 1.2, 1.3, 1.4, 1.5];
const DEFAULT_PREFERENCES = {
  appearance: 'light',
  zoom: 1,
  highlightHeadings: false,
  highlightLinks: false,
  textMagnifier: false,
};

function loadPreferences() {
  try {
    const saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || 'null');
    if (!saved || typeof saved !== 'object') return DEFAULT_PREFERENCES;
    return {
      appearance: saved.appearance === 'dark' ? 'dark' : 'light',
      zoom: ZOOM_STEPS.includes(saved.zoom) ? saved.zoom : 1,
      highlightHeadings: saved.highlightHeadings === true,
      highlightLinks: saved.highlightLinks === true,
      textMagnifier: saved.textMagnifier === true,
    };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

function AccessibilityIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <circle cx="12" cy="4" r="2" />
      <path d="M4 8h16M12 8v7m0 0-5 7m5-7 5 7" />
    </svg>
  );
}

function ThemeIcon({ appearance }) {
  return appearance === 'dark' ? (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42" />
    </svg>
  ) : (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M20.2 15.3A8.5 8.5 0 0 1 8.7 3.8 8.5 8.5 0 1 0 20.2 15.3Z" />
    </svg>
  );
}

function getTextAtPoint(x, y) {
  const hit = document.elementFromPoint(x, y);
  const excluded = '.text-magnifier, input, textarea, select, [contenteditable="true"]';
  if (!hit || hit.closest('.text-magnifier')) return null;

  const resultFromElement = (element, text = element?.innerText) => {
    const value = text?.replace(/\s+/g, ' ').trim();
    return value ? { text: value, direction: window.getComputedStyle(element).direction } : null;
  };

  // Image-based branding has no text node for the caret API to inspect.
  const brand = hit.closest('.topbar__brand');
  if (brand) return { text: 'HerProof', direction: 'ltr' };

  // File inputs cover upload cards, so resolve their visible title from the card instead.
  const drop = hit.closest('.drop');
  if (drop) {
    const visibleText = [...drop.querySelectorAll('.t, .s')]
      .map((element) => element.innerText?.trim())
      .filter(Boolean)
      .join(' ');
    if (visibleText) return resultFromElement(drop, visibleText);
  }

  // Keep a step number and its label together even though they are separate elements.
  const step = hit.closest('.stepper .step-pill');
  if (step) {
    const visibleText = [...step.querySelectorAll(':scope > span')]
      .map((element) => element.innerText?.trim())
      .filter(Boolean)
      .join(' ');
    if (visibleText) return resultFromElement(step, visibleText);
  }

  // The accessibility panel is part of the page content and can be magnified too.
  const accessibilityItem = hit.closest(
    '.accessibility-panel__heading, .accessibility-panel__option, .accessibility-panel__zoom, .accessibility-panel__appearance, .accessibility-panel__hint',
  );
  if (accessibilityItem) {
    const result = resultFromElement(accessibilityItem);
    if (result) return result;
  }

  const control = hit.closest('button, a, [role="button"]');
  if (control) {
    const result = resultFromElement(control);
    if (result) return result;
    const label = control.getAttribute('aria-label');
    if (label) return resultFromElement(control, label);
  }

  if (hit.closest(excluded)) return null;

  const documentWithCaret = document;
  const caret = documentWithCaret.caretPositionFromPoint?.(x, y);
  const range = caret
    ? null
    : documentWithCaret.caretRangeFromPoint?.(x, y);
  let node = caret?.offsetNode ?? range?.startContainer;
  let offset = caret?.offset ?? range?.startOffset ?? 0;

  if (node?.nodeType !== Node.TEXT_NODE) {
    if (!node) {
      const container = hit.closest('h1, h2, h3, h4, p, li, label, [role="group"]');
      return resultFromElement(container);
    }
    const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT, {
      acceptNode: (candidate) => candidate.textContent?.trim()
        ? NodeFilter.FILTER_ACCEPT
        : NodeFilter.FILTER_REJECT,
    });
    const textNodes = [];
    while (walker.nextNode()) textNodes.push(walker.currentNode);
    if (!textNodes.length) {
      const container = hit.closest('h1, h2, h3, h4, p, li, label, [role="group"]');
      return resultFromElement(container);
    }
    node = textNodes[Math.min(offset, textNodes.length - 1)] ?? textNodes.at(-1);
    offset = 0;
  }

  const text = node.textContent ?? '';
  if (!text.trim()) return null;

  const parent = node.parentElement;
  if (!parent || parent.closest(excluded)) {
    return null;
  }

  const start = Math.max(0, offset - 36);
  const end = Math.min(text.length, offset + 60);
  const excerpt = text.slice(start, end).replace(/\s+/g, ' ').trim();
  if (!excerpt) return null;

  return {
    text: `${start > 0 ? '…' : ''}${excerpt}${end < text.length ? '…' : ''}`,
    direction: window.getComputedStyle(parent).direction,
  };
}

export default function AccessibilityWidget({ locale = 'he' }) {
  const [preferences, setPreferences] = useState(loadPreferences);
  const [isOpen, setIsOpen] = useState(false);
  const [magnifiedText, setMagnifiedText] = useState('');
  const [magnifiedDirection, setMagnifiedDirection] = useState('rtl');
  const triggerRef = useRef(null);
  const panelRef = useRef(null);
  const magnifierRef = useRef(null);
  const lastMagnifiedTextRef = useRef('');

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.appearance = preferences.appearance;
    root.dataset.a11yHeadings = String(preferences.highlightHeadings);
    root.dataset.a11yLinks = String(preferences.highlightLinks);
    root.style.setProperty('--a11y-zoom', String(preferences.zoom));
    const zoomForWidth = Math.max(1, preferences.zoom);
    root.style.setProperty('--a11y-content-width', `${Math.min(100, 100 / zoomForWidth)}%`);
    root.style.setProperty('--a11y-content-max-width', `${920 / zoomForWidth}px`);

    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(preferences));
    } catch {
      // Preferences remain active for the current page if browser storage is unavailable.
    }
  }, [preferences]);

  useEffect(() => {
    if (!isOpen) return undefined;

    panelRef.current?.querySelector('button')?.focus();
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  useEffect(() => {
    if (!preferences.textMagnifier) {
      setMagnifiedText('');
      lastMagnifiedTextRef.current = '';
      return undefined;
    }

    let animationFrame = 0;
    let latestPointer = null;
    let activeTouchPointer = null;
    let pendingTouchPointer = null;
    let touchStartPoint = null;
    let lastTouchPoint = null;
    let touchLongPressTimer = 0;
    let touchHideTimer = 0;
    let clickSuppressTimer = 0;
    let suppressNextTouchClick = false;

    const clearMagnifiedText = () => {
      lastMagnifiedTextRef.current = '';
      setMagnifiedText('');
    };

    const updateLensPosition = (x, y, pointerType = 'mouse') => {
      const lens = magnifierRef.current;
      if (!lens) return;

      const bounds = lens.getBoundingClientRect();
      const gap = pointerType === 'touch' ? 34 : 18;
      let left = x + gap;
      let top = pointerType === 'touch' ? y - bounds.height - gap : y + gap;
      if (left + bounds.width > window.innerWidth - 8) left = x - bounds.width - gap;
      if (top < 8 && pointerType === 'touch') top = y + gap;
      if (top + bounds.height > window.innerHeight - 8) top = y - bounds.height - gap;
      left = Math.max(8, Math.min(left, window.innerWidth - bounds.width - 8));
      top = Math.max(8, Math.min(top, window.innerHeight - bounds.height - 8));
      lens.style.transform = `translate3d(${left}px, ${top}px, 0)`;
    };

    const updateMagnifier = (x, y, pointerType) => {
      latestPointer = { x, y, pointerType };
      if (animationFrame) return;

      animationFrame = window.requestAnimationFrame(() => {
        animationFrame = 0;
        const point = latestPointer;
        if (!point) return;

        updateLensPosition(point.x, point.y, point.pointerType);
        const result = getTextAtPoint(point.x, point.y);
        if (!result) {
          clearMagnifiedText();
          return;
        }

        if (result.text !== lastMagnifiedTextRef.current) {
          lastMagnifiedTextRef.current = result.text;
          setMagnifiedText(result.text);
          setMagnifiedDirection(result.direction);
        }
      });
    };

    const handlePointerDown = (event) => {
      if (event.pointerType !== 'touch') return;
      pendingTouchPointer = event.pointerId;
      touchStartPoint = { x: event.clientX, y: event.clientY };
      lastTouchPoint = touchStartPoint;
      window.clearTimeout(touchHideTimer);
      window.clearTimeout(touchLongPressTimer);
      touchLongPressTimer = window.setTimeout(() => {
        if (pendingTouchPointer !== event.pointerId) return;
        pendingTouchPointer = null;
        activeTouchPointer = event.pointerId;
        updateMagnifier(touchStartPoint.x, touchStartPoint.y, 'touch');
      }, 450);
    };

    const handlePointerMove = (event) => {
      if (event.pointerType === 'touch') {
        if (event.pointerId !== activeTouchPointer && event.pointerId !== pendingTouchPointer) return;
        if (event.pointerId === pendingTouchPointer && touchStartPoint) {
          const distance = Math.hypot(
            event.clientX - touchStartPoint.x,
            event.clientY - touchStartPoint.y,
          );
          if (distance > 12) {
            window.clearTimeout(touchLongPressTimer);
            pendingTouchPointer = null;
            touchStartPoint = null;
            return;
          }
        }
        if (event.pointerId === activeTouchPointer) {
          lastTouchPoint = { x: event.clientX, y: event.clientY };
        }
      }
      updateMagnifier(event.clientX, event.clientY, event.pointerType);
    };

    const handlePointerUp = (event) => {
      if (event.pointerType !== 'touch') return;
      window.clearTimeout(touchLongPressTimer);
      if (event.pointerId === pendingTouchPointer) {
        pendingTouchPointer = null;
        touchStartPoint = null;
        return;
      }
      if (event.pointerId !== activeTouchPointer) return;

      activeTouchPointer = null;
      touchStartPoint = null;
      lastTouchPoint = null;
      if (event.type === 'pointerup') {
        // A long press inspects text; it must not also activate the underlying control.
        suppressNextTouchClick = true;
        clickSuppressTimer = window.setTimeout(() => {
          suppressNextTouchClick = false;
        }, 700);
        touchHideTimer = window.setTimeout(clearMagnifiedText, 1800);
      } else {
        clearMagnifiedText();
      }
    };

    const handleTouchMove = (event) => {
      if (activeTouchPointer === null || !event.touches.length) return;
      event.preventDefault();
      const touch = event.touches[0];
      const previous = lastTouchPoint;
      if (previous) window.scrollBy(0, previous.y - touch.clientY);
      lastTouchPoint = { x: touch.clientX, y: touch.clientY };
      updateMagnifier(touch.clientX, touch.clientY, 'touch');
    };

    const handleTouchClick = (event) => {
      if (!suppressNextTouchClick || event.detail === 0) return;
      suppressNextTouchClick = false;
      window.clearTimeout(clickSuppressTimer);
      event.preventDefault();
      event.stopImmediatePropagation();
    };

    const handleContextMenu = (event) => {
      if (activeTouchPointer !== null) event.preventDefault();
    };

    const handleFocusIn = (event) => {
      if (activeTouchPointer !== null || pendingTouchPointer !== null) return;
      const target = event.target;
      if (!(target instanceof Element) || target.closest('.text-magnifier, .accessibility-fab')) return;
      const bounds = target.getBoundingClientRect();
      updateMagnifier(bounds.left + bounds.width / 2, bounds.top + bounds.height / 2, 'keyboard');
    };

    const handleFocusOut = (event) => {
      if (!event.relatedTarget) clearMagnifiedText();
    };

    const handlePointerLeave = (event) => {
      if (event.pointerType === 'touch') return;
      if (!event.relatedTarget) clearMagnifiedText();
    };

    document.addEventListener('pointerdown', handlePointerDown, { passive: true });
    document.addEventListener('pointermove', handlePointerMove, { passive: true });
    document.addEventListener('pointerup', handlePointerUp, { passive: true });
    document.addEventListener('pointercancel', handlePointerUp, { passive: true });
    document.addEventListener('pointerout', handlePointerLeave);
    document.addEventListener('touchmove', handleTouchMove, { passive: false });
    document.addEventListener('click', handleTouchClick, true);
    document.addEventListener('contextmenu', handleContextMenu);
    document.addEventListener('focusin', handleFocusIn);
    document.addEventListener('focusout', handleFocusOut);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('pointermove', handlePointerMove);
      document.removeEventListener('pointerup', handlePointerUp);
      document.removeEventListener('pointercancel', handlePointerUp);
      document.removeEventListener('pointerout', handlePointerLeave);
      document.removeEventListener('touchmove', handleTouchMove);
      document.removeEventListener('click', handleTouchClick, true);
      document.removeEventListener('contextmenu', handleContextMenu);
      document.removeEventListener('focusin', handleFocusIn);
      document.removeEventListener('focusout', handleFocusOut);
      window.clearTimeout(touchHideTimer);
      window.clearTimeout(touchLongPressTimer);
      window.clearTimeout(clickSuppressTimer);
      if (animationFrame) window.cancelAnimationFrame(animationFrame);
    };
  }, [preferences.textMagnifier]);

  const updatePreference = (key, value) => {
    setPreferences((current) => ({ ...current, [key]: value }));
  };

  const changeZoom = (direction) => {
    const index = ZOOM_STEPS.indexOf(preferences.zoom);
    const nextIndex = Math.max(0, Math.min(ZOOM_STEPS.length - 1, index + direction));
    updatePreference('zoom', ZOOM_STEPS[nextIndex]);
  };

  const resetPreferences = () => setPreferences(DEFAULT_PREFERENCES);

  return (
    <div className="accessibility-widget" dir={LANGUAGE_META[locale].dir}>
      {isOpen && (
        <section
          className="accessibility-panel"
          id="accessibility-panel"
          ref={panelRef}
          role="region"
          aria-label={t(locale, 'a11yTitle')}
        >
          <div className="accessibility-panel__heading">
            <h2>{t(locale, 'a11yTitle')}</h2>
            <button
              type="button"
              className="accessibility-panel__close"
              aria-label={t(locale, 'accessibilityClose')}
              onClick={() => {
                setIsOpen(false);
                triggerRef.current?.focus();
              }}
            >
              <span aria-hidden="true">×</span>
            </button>
          </div>

          <div className="accessibility-panel__top-controls">
            <button type="button" className="accessibility-panel__reset" onClick={resetPreferences}>
              {t(locale, 'a11yReset')}
            </button>
            <div className="accessibility-panel__appearance" role="group" aria-label={t(locale, 'a11yAppearance')}>
              <span>{t(locale, 'a11yAppearance')}</span>
              <div className="accessibility-panel__appearance-options">
                <button
                  type="button"
                  aria-pressed={preferences.appearance === 'light'}
                  onClick={() => updatePreference('appearance', 'light')}
                >
                  <ThemeIcon appearance="dark" />
                  {t(locale, 'a11yLight')}
                </button>
                <button
                  type="button"
                  aria-pressed={preferences.appearance === 'dark'}
                  onClick={() => updatePreference('appearance', 'dark')}
                >
                  <ThemeIcon appearance="light" />
                  {t(locale, 'a11yDark')}
                </button>
              </div>
            </div>
          </div>

          <div className="accessibility-panel__zoom">
            <span id="zoom-label">{t(locale, 'a11yZoom')}</span>
            <div className="accessibility-panel__zoom-controls" aria-labelledby="zoom-label">
              <button
                type="button"
                onClick={() => changeZoom(-1)}
                disabled={preferences.zoom === ZOOM_STEPS[0]}
                aria-label={t(locale, 'a11yZoomOut')}
              >
                −
              </button>
              <output aria-live="polite">{Math.round(preferences.zoom * 100)}%</output>
              <button
                type="button"
                onClick={() => changeZoom(1)}
                disabled={preferences.zoom === ZOOM_STEPS[ZOOM_STEPS.length - 1]}
                aria-label={t(locale, 'a11yZoom')}
              >
                +
              </button>
            </div>
          </div>

          <label className="accessibility-panel__option">
            <input
              type="checkbox"
              checked={preferences.highlightHeadings}
              onChange={(event) => updatePreference('highlightHeadings', event.target.checked)}
            />
            <span>{t(locale, 'a11yHeadings')}</span>
          </label>

          <label className="accessibility-panel__option">
            <input
              type="checkbox"
              checked={preferences.highlightLinks}
              onChange={(event) => updatePreference('highlightLinks', event.target.checked)}
            />
            <span>{t(locale, 'a11yLinks')}</span>
          </label>

          <label className="accessibility-panel__option">
            <input
              type="checkbox"
              checked={preferences.textMagnifier}
              onChange={(event) => updatePreference('textMagnifier', event.target.checked)}
            />
            <span>{t(locale, 'a11yMagnifier')}</span>
          </label>
          {preferences.textMagnifier && (
            <p className="accessibility-panel__hint">
              {t(locale, 'a11yHint')}
            </p>
          )}
        </section>
      )}

      <button
        ref={triggerRef}
        type="button"
        className="floating-control accessibility-fab"
        aria-label={t(locale, isOpen ? 'accessibilityClose' : 'accessibilityOpen')}
        aria-expanded={isOpen}
        aria-controls="accessibility-panel"
        onClick={() => setIsOpen((open) => !open)}
      >
        <AccessibilityIcon />
      </button>

      {preferences.textMagnifier && typeof document !== 'undefined'
        ? createPortal(
            <div
              ref={magnifierRef}
              className={`text-magnifier${magnifiedText ? ' text-magnifier--visible' : ''}`}
              aria-hidden="true"
              dir={magnifiedDirection}
            >
              {magnifiedText}
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}
