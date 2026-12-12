import React, { useState, useRef, useEffect, useLayoutEffect, useCallback, startTransition } from 'react';
import { NavTab, UserProfile } from '../types';
import { Home, Sparkles, Compass, Bell, User } from 'lucide-react';
import { motion, useMotionValue, useSpring } from 'motion/react';
import { getEffectiveAvatarUrl, handleAvatarImageError } from '../lib/defaultAvatar';

interface BottomNavProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  unreadCount: number;
  language?: 'en' | 'hi';
  profile?: UserProfile;
  onOpenSearch?: () => void;
  isBarsHidden?: boolean;
  onBarsVisibilityChange?: (hidden: boolean) => void;
  onInteractionStart?: () => void;
  onInteractionEnd?: () => void;
}

interface SlotRect {
  x: number;
  w: number;
  top: number;
  h: number;
  center: number;
}

interface DragState {
  pointerId: number;
  startX: number;
  startY: number;
  lastX: number;
  lastTime: number;
  startIdx: number;
  navLeft: number;
  activeScrub: boolean;
}

const HOLD_DELAY_MS = 110;
const DRAG_THRESHOLD_PX = 6;

const PILL_X_SPRING = { stiffness: 520, damping: 35, mass: 0.42 };
const PILL_SCALE_SPRING = { stiffness: 560, damping: 32, mass: 0.35 };

export const BottomNav: React.FC<BottomNavProps> = React.memo(({
  activeTab,
  onSelectTab,
  unreadCount,
  profile,
  onBarsVisibilityChange,
  onInteractionStart,
  onInteractionEnd,
}) => {
  const isHi = profile?.language === 'hi';
  const avatarUrl = getEffectiveAvatarUrl(profile?.avatarUrl);

  const navRef = useRef<HTMLElement | null>(null);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const slotsRef = useRef<SlotRect[]>([]);
  const hasMeasuredRef = useRef(false);

  const dragStateRef = useRef<DragState | null>(null);
  const holdTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const settleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const velocityIdleRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const interactionEndRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastPointerHandledAtRef = useRef(0);

  const [isScrubbing, setIsScrubbing] = useState(false);

  // Track if fullscreen modal (e.g. Profile Edit) is active on mobile
  const [isModalOpen, setIsModalOpen] = useState(() =>
    typeof document !== 'undefined' && document.body.classList.contains('modal-fullscreen-open')
  );

  useEffect(() => {
    const handleModalOpen = () => setIsModalOpen(true);
    const handleModalClose = () => setIsModalOpen(false);

    window.addEventListener('vyron_modal_opened', handleModalOpen);
    window.addEventListener('vyron_modal_closed', handleModalClose);

    return () => {
      window.removeEventListener('vyron_modal_opened', handleModalOpen);
      window.removeEventListener('vyron_modal_closed', handleModalClose);
    };
  }, []);

  const tabs = [
    {
      id: 'home' as NavTab,
      label: isHi ? 'होम' : 'Home',
      icon: (isActive: boolean) => (
        <Home
          className="w-5 h-5 sm:w-[22px] sm:h-[22px] shrink-0 pointer-events-none"
          strokeWidth={isActive ? 2.5 : 2.2}
        />
      ),
      badge: 0,
    },
    {
      id: 'tools' as NavTab,
      label: isHi ? 'AI टूल्स' : 'AI Tools',
      icon: (isActive: boolean) => (
        <Sparkles
          className="w-5 h-5 sm:w-[22px] sm:h-[22px] shrink-0 pointer-events-none"
          strokeWidth={isActive ? 2.5 : 2.2}
        />
      ),
      badge: 0,
    },
    {
      id: 'explore' as NavTab,
      label: isHi ? 'खोजें' : 'Explore',
      icon: (isActive: boolean) => (
        <Compass
          className="w-5 h-5 sm:w-[22px] sm:h-[22px] shrink-0 pointer-events-none"
          strokeWidth={isActive ? 2.5 : 2.2}
        />
      ),
      badge: 0,
    },
    {
      id: 'notifications' as NavTab,
      label: isHi ? 'अलर्ट' : 'Alerts',
      icon: (isActive: boolean) => (
        <Bell
          className="w-5 h-5 sm:w-[22px] sm:h-[22px] shrink-0 pointer-events-none"
          strokeWidth={isActive ? 2.5 : 2.2}
        />
      ),
      badge: unreadCount,
    },
    {
      id: 'profile' as NavTab,
      label: isHi ? 'प्रोफ़ाइल' : 'Profile',
      icon: (isActive: boolean) => (
        <div
          className={`w-5 h-5 sm:w-[22px] sm:h-[22px] rounded-full overflow-hidden shrink-0 border pointer-events-none transition-transform duration-150 ${
            isActive
              ? 'border-slate-900 dark:border-white ring-2 ring-slate-900/30 dark:ring-white/40 scale-105 shadow-xs'
              : 'border-slate-300/80 dark:border-white/25'
          }`}
        >
          {avatarUrl ? (
            <img
              key={avatarUrl}
              src={avatarUrl}
              alt="Profile"
              className="w-full h-full object-cover pointer-events-none"
              referrerPolicy="no-referrer"
              onError={handleAvatarImageError}
            />
          ) : (
            <User className="w-full h-full p-0.5 text-current pointer-events-none" strokeWidth={isActive ? 2.5 : 2.2} />
          )}
        </div>
      ),
      badge: 0,
    },
  ];

  const activeIndex = Math.max(0, tabs.findIndex((t) => t.id === activeTab));
  const [previewIndex, setPreviewIndex] = useState(activeIndex);
  const previewIndexRef = useRef(activeIndex);

  // GPU-driven liquid drop motion values (zero React re-renders per drag frame)
  const rawX = useMotionValue(0);
  const smoothX = useSpring(rawX, PILL_X_SPRING);
  const pillW = useMotionValue(0);
  const pillTop = useMotionValue(9);
  const pillH = useMotionValue(40);
  const pillOpacity = useMotionValue(0);

  const rawScaleX = useMotionValue(1);
  const rawScaleY = useMotionValue(1);
  const smoothScaleX = useSpring(rawScaleX, PILL_SCALE_SPRING);
  const smoothScaleY = useSpring(rawScaleY, PILL_SCALE_SPRING);

  const triggerHaptic = useCallback((ms: number) => {
    if (typeof window !== 'undefined' && 'vibrate' in navigator) {
      try {
        navigator.vibrate(ms);
      } catch {}
    }
  }, []);

  const clearGestureTimers = useCallback(() => {
    if (holdTimerRef.current) {
      clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    if (velocityIdleRef.current) {
      clearTimeout(velocityIdleRef.current);
      velocityIdleRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      clearGestureTimers();
      if (settleTimerRef.current) clearTimeout(settleTimerRef.current);
      if (interactionEndRef.current) clearTimeout(interactionEndRef.current);
    };
  }, [clearGestureTimers]);

  const measureSlots = useCallback((snapToIdx?: number) => {
    const nav = navRef.current;
    if (!nav) return;
    const insetX = typeof window !== 'undefined' && window.innerWidth >= 640 ? 4 : 2;
    const measured: SlotRect[] = [];

    for (let i = 0; i < 5; i++) {
      const btn = tabRefs.current[i];
      if (!btn) continue;
      const x = btn.offsetLeft + insetX;
      const w = Math.max(0, btn.offsetWidth - insetX * 2);
      const top = btn.offsetTop + 4;
      const h = Math.max(0, btn.offsetHeight - 8);
      measured.push({ x, w, top, h, center: x + w / 2 });
    }

    if (measured.length !== 5) return;
    slotsRef.current = measured;

    const targetIdx = snapToIdx ?? previewIndexRef.current;
    const slot = measured[targetIdx] || measured[0];
    pillW.jump(slot.w);
    pillTop.jump(slot.top);
    pillH.jump(slot.h);

    if (!hasMeasuredRef.current || !dragStateRef.current?.activeScrub) {
      rawX.jump(slot.x);
      smoothX.jump(slot.x);
      hasMeasuredRef.current = true;
    }
    pillOpacity.jump(1);
  }, [pillH, pillOpacity, pillTop, pillW, rawX, smoothX]);

  useLayoutEffect(() => {
    measureSlots(activeIndex);
    const nav = navRef.current;
    if (!nav || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => {
      measureSlots(previewIndexRef.current);
    });
    observer.observe(nav);
    return () => observer.disconnect();
  }, [measureSlots]); // eslint-disable-line react-hooks/exhaustive-deps

  // Keep pill aligned whenever activeTab updates externally (e.g. header logo / quick menu)
  useEffect(() => {
    if (dragStateRef.current?.activeScrub) return;
    previewIndexRef.current = activeIndex;
    setPreviewIndex(activeIndex);
    const slot = slotsRef.current[activeIndex];
    if (slot) {
      pillW.set(slot.w);
      pillTop.set(slot.top);
      pillH.set(slot.h);
      rawX.set(slot.x);
    } else {
      measureSlots(activeIndex);
    }
  }, [activeIndex, measureSlots, pillH, pillTop, pillW, rawX]);

  const findNearestSlot = useCallback((localX: number): number => {
    const slots = slotsRef.current;
    if (!slots.length) return activeIndex;
    let bestIdx = 0;
    let bestDist = Infinity;
    for (let i = 0; i < slots.length; i++) {
      const dist = Math.abs(localX - slots[i].center);
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = i;
      }
    }
    return bestIdx;
  }, [activeIndex]);

  const movePillToPointer = useCallback((localX: number, velocityPxPerMs = 0) => {
    const slots = slotsRef.current;
    if (!slots.length) return;
    const first = slots[0];
    const last = slots[slots.length - 1];
    const desiredX = localX - first.w / 2;

    // Gentle elastic resistance past the first and last tab edges
    let clampedX = desiredX;
    if (desiredX < first.x) {
      clampedX = first.x - (first.x - desiredX) * 0.14;
    } else if (desiredX > last.x) {
      clampedX = last.x + (desiredX - last.x) * 0.14;
    }

    rawX.set(clampedX);

    const speedStretch = Math.min(0.12, Math.abs(velocityPxPerMs) * 0.075);
    rawScaleX.set(1.05 + speedStretch);
    rawScaleY.set(1.04 - speedStretch * 0.55);

    if (velocityIdleRef.current) clearTimeout(velocityIdleRef.current);
    velocityIdleRef.current = setTimeout(() => {
      if (dragStateRef.current?.activeScrub) {
        rawScaleX.set(1.06);
        rawScaleY.set(1.05);
      }
    }, 65);

    const hoveredIdx = findNearestSlot(localX);
    if (hoveredIdx !== previewIndexRef.current) {
      previewIndexRef.current = hoveredIdx;
      setPreviewIndex(hoveredIdx);
      triggerHaptic(5);
    }
  }, [findNearestSlot, rawScaleX, rawScaleY, rawX, triggerHaptic]);

  const beginScrub = useCallback((clientX: number) => {
    const state = dragStateRef.current;
    const nav = navRef.current;
    if (!state || state.activeScrub) return;

    state.activeScrub = true;
    setIsScrubbing(true);
    clearGestureTimers();

    if (nav && !nav.hasPointerCapture(state.pointerId)) {
      try {
        nav.setPointerCapture(state.pointerId);
      } catch {}
    }

    triggerHaptic(6);
    movePillToPointer(clientX - state.navLeft, 0);
  }, [clearGestureTimers, movePillToPointer, triggerHaptic]);

  const commitTabSelection = useCallback((targetIndex: number, fromScrub: boolean) => {
    if (targetIndex < 0 || targetIndex >= tabs.length) return;
    const slot = slotsRef.current[targetIndex];
    const didChange = targetIndex !== activeIndex;

    onBarsVisibilityChange?.(false);

    previewIndexRef.current = targetIndex;
    setPreviewIndex(targetIndex);

    if (slot) {
      pillW.set(slot.w);
      rawX.set(slot.x);
    }

    if (settleTimerRef.current) clearTimeout(settleTimerRef.current);

    if (!fromScrub && didChange) {
      // Brief hydrodynamic glide pulse on crisp tab tap
      const jumpSpan = Math.min(3, Math.abs(targetIndex - activeIndex));
      rawScaleX.set(1.05 + jumpSpan * 0.025);
      rawScaleY.set(0.95);
      settleTimerRef.current = setTimeout(() => {
        rawScaleX.set(1);
        rawScaleY.set(1);
      }, 115);
    } else {
      rawScaleX.set(1);
      rawScaleY.set(1);
    }

    if (!fromScrub) {
      triggerHaptic(7);
    }

    if (didChange) {
      const targetId = tabs[targetIndex].id;
      startTransition(() => {
        onSelectTab(targetId);
      });
    }
  }, [activeIndex, onBarsVisibilityChange, onSelectTab, pillW, rawScaleX, rawScaleY, rawX, tabs, triggerHaptic]);

  const scheduleInteractionEnd = useCallback(() => {
    if (interactionEndRef.current) clearTimeout(interactionEndRef.current);
    interactionEndRef.current = setTimeout(() => {
      onInteractionEnd?.();
    }, 180);
  }, [onInteractionEnd]);

  const handlePointerDown = (e: React.PointerEvent<HTMLElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const nav = navRef.current;
    if (!nav) return;

    onBarsVisibilityChange?.(false);
    onInteractionStart?.();

    if (!slotsRef.current.length) {
      measureSlots(activeIndex);
    }

    const rect = nav.getBoundingClientRect();
    const localX = e.clientX - rect.left;
    const startIdx = findNearestSlot(localX);

    clearGestureTimers();
    if (settleTimerRef.current) clearTimeout(settleTimerRef.current);

    dragStateRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      lastTime: performance.now(),
      startIdx,
      navLeft: rect.left,
      activeScrub: false,
    };

    // Press-and-hold engages live continuous scrubbing pill smoothly
    holdTimerRef.current = setTimeout(() => {
      const current = dragStateRef.current;
      if (current && current.pointerId === e.pointerId && !current.activeScrub) {
        beginScrub(current.lastX);
      }
    }, HOLD_DELAY_MS);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    const state = dragStateRef.current;
    if (!state || state.pointerId !== e.pointerId) return;

    const now = performance.now();
    const dt = Math.max(8, now - state.lastTime);
    const vx = (e.clientX - state.lastX) / dt;
    state.lastX = e.clientX;
    state.lastTime = now;

    if (!state.activeScrub) {
      const dx = e.clientX - state.startX;
      const dy = e.clientY - state.startY;
      if (Math.abs(dx) >= DRAG_THRESHOLD_PX && Math.abs(dx) >= Math.abs(dy) * 0.7) {
        beginScrub(e.clientX);
      } else if (Math.abs(dy) > 14 && Math.abs(dy) > Math.abs(dx)) {
        clearGestureTimers();
      }
      return;
    }

    movePillToPointer(e.clientX - state.navLeft, vx);
  };

  const finishPointerGesture = (e: React.PointerEvent<HTMLElement>, cancelled: boolean) => {
    const state = dragStateRef.current;
    if (!state || state.pointerId !== e.pointerId) return;

    dragStateRef.current = null;
    clearGestureTimers();
    setIsScrubbing(false);

    const nav = navRef.current;
    if (nav && nav.hasPointerCapture(state.pointerId)) {
      try {
        nav.releasePointerCapture(state.pointerId);
      } catch {}
    }

    scheduleInteractionEnd();

    if (cancelled) {
      previewIndexRef.current = activeIndex;
      setPreviewIndex(activeIndex);
      const slot = slotsRef.current[activeIndex];
      if (slot) rawX.set(slot.x);
      rawScaleX.set(1);
      rawScaleY.set(1);
      return;
    }

    lastPointerHandledAtRef.current = performance.now();

    if (state.activeScrub) {
      const finalIdx = findNearestSlot(e.clientX - state.navLeft);
      commitTabSelection(finalIdx, true);
      return;
    }

    const totalDx = Math.abs(e.clientX - state.startX);
    const totalDy = Math.abs(e.clientY - state.startY);
    if (totalDx <= 18 && totalDy <= 18) {
      commitTabSelection(state.startIdx, false);
    } else {
      const fallbackSlot = slotsRef.current[activeIndex];
      if (fallbackSlot) rawX.set(fallbackSlot.x);
      rawScaleX.set(1);
      rawScaleY.set(1);
    }
  };

  const handleNavKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      const next = (activeIndex + 1) % tabs.length;
      commitTabSelection(next, false);
      tabRefs.current[next]?.focus();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      const prev = (activeIndex - 1 + tabs.length) % tabs.length;
      commitTabSelection(prev, false);
      tabRefs.current[prev]?.focus();
    }
  };

  return (
    <>
      {/* 🌊 Liquid Glass SVG Filter - Smooth water distortion */}
      <svg id="liquid-distort-svg" aria-hidden="true" focusable="false">
        <defs>
          <filter id="liquid-distort" x="-20%" y="-20%" width="140%" height="140%">
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.012 0.012"
              numOctaves="2"
              seed="92"
              result="noise"
            />
            <feGaussianBlur in="noise" stdDeviation="0.8" result="blurred" />
            <feDisplacementMap
              in="SourceGraphic"
              in2="blurred"
              scale="6"
              xChannelSelector="R"
              yChannelSelector="G"
            />
          </filter>
        </defs>
      </svg>

      <div
        className={`bottom-nav-wrapper fixed inset-x-0 bottom-3 sm:bottom-4 z-40 flex justify-center items-center pointer-events-none pb-[env(safe-area-inset-bottom)] px-3 select-none transition-all duration-200 ${
          isModalOpen ? 'max-lg:hidden max-lg:opacity-0 max-lg:pointer-events-none' : ''
        }`}
        style={{ transform: 'translate3d(0,0,0)' }}
      >
        {/* 💧 Transparent Liquid Nav Bar with Live Press-and-Hold Scrubbing & Instant Smooth Taps */}
        <nav
          ref={navRef}
          id="nav"
          aria-label="Primary navigation"
          className={`liquid-nav pointer-events-auto w-[94%] sm:w-full max-w-md sm:max-w-lg xl:max-w-xl mx-auto ${
            isScrubbing ? 'cursor-grabbing' : ''
          }`}
          style={{
            transform: 'translate3d(0,0,0)',
            contain: 'layout style',
            touchAction: 'none',
            WebkitTouchCallout: 'none',
          }}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={(e) => finishPointerGesture(e, false)}
          onPointerCancel={(e) => finishPointerGesture(e, true)}
          onLostPointerCapture={(e) => finishPointerGesture(e, true)}
          onKeyDown={handleNavKeyDown}
          onClick={(e) => e.stopPropagation()}
          onContextMenu={(e) => e.preventDefault()}
        >
          {/* 💧 Single GPU-accelerated sliding cylindrical rainbow pill (tracks finger/cursor smoothly at 60-120fps) */}
          <motion.div
            id="drop"
            aria-hidden="true"
            className="absolute left-0 rounded-full z-0 pointer-events-none shadow-md"
            style={{
              x: smoothX,
              width: pillW,
              top: pillTop,
              height: pillH,
              opacity: pillOpacity,
              scaleX: smoothScaleX,
              scaleY: smoothScaleY,
              transformOrigin: 'center center',
              willChange: 'transform',
              background: 'linear-gradient(135deg, #2563eb 0%, #ec4899 35%, #facc15 65%, #f97316 100%)',
            }}
          />

          {tabs.map((tab, idx) => {
            const isHighlighted = previewIndex === idx;
            const isActive = activeIndex === idx;
            return (
              <motion.button
                key={tab.id}
                ref={(el) => {
                  tabRefs.current[idx] = el;
                }}
                type="button"
                data-i={idx}
                id={`tab-btn-${tab.id}`}
                aria-current={isActive ? 'page' : undefined}
                whileTap={isScrubbing ? undefined : { scale: 0.95 }}
                transition={{ type: 'spring', stiffness: 520, damping: 28, mass: 0.35 }}
                onContextMenu={(e) => e.preventDefault()}
                onClick={(e) => {
                  e.stopPropagation();
                  // Pointer taps already committed cleanly on pointerUp; keep onClick active for keyboard/assistive clicks
                  if (performance.now() - lastPointerHandledAtRef.current < 320) return;
                  commitTabSelection(idx, false);
                }}
                className={`tab relative z-10 flex flex-col items-center justify-center py-1.5 px-1 sm:px-2 rounded-full select-none min-h-[48px] sm:min-h-[52px] w-full group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                  isScrubbing ? 'cursor-grabbing' : 'cursor-pointer'
                } ${isHighlighted ? 'active' : ''}`}
                style={{ WebkitTouchCallout: 'none' }}
              >
                {/* ✨ Hover Glow for Inactive Tabs */}
                {!isHighlighted && !isScrubbing && (
                  <div
                    className="absolute inset-y-1 inset-x-1 rounded-full z-0 opacity-0 group-hover:opacity-[0.15] dark:group-hover:opacity-[0.25] transition-opacity duration-150 pointer-events-none"
                    style={{
                      background: 'linear-gradient(135deg, #2563eb, #ec4899, #facc15, #10b981, #f97316)',
                    }}
                  />
                )}

                <div
                  className={`relative z-10 flex flex-col items-center justify-center transition-colors duration-150 ${
                    isHighlighted
                      ? 'text-white font-black drop-shadow-[0_1px_3px_rgba(0,0,0,0.8)]'
                      : 'text-slate-900 dark:text-white font-extrabold group-hover:text-[#ec4899] dark:group-hover:text-[#facc15] drop-shadow-sm dark:drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]'
                  }`}
                >
                  <motion.div
                    className="relative flex-shrink-0 flex items-center justify-center pointer-events-none"
                    animate={{
                      scale: isHighlighted ? (isScrubbing ? 1.18 : 1.12) : 1,
                      y: isHighlighted ? (isScrubbing ? -2 : -1) : 0,
                    }}
                    transition={{ type: 'spring', stiffness: 520, damping: 28, mass: 0.32 }}
                  >
                    {tab.icon(isHighlighted)}
                    {tab.badge > 0 && (
                      <motion.span
                        initial={{ scale: 0 }}
                        animate={{ scale: 1 }}
                        transition={{ type: 'spring', stiffness: 600, damping: 25 }}
                        className="absolute -top-1 -right-1.5 min-w-[14px] h-[14px] px-1 bg-red-600 text-[9px] font-black text-white rounded-full ring-2 ring-white dark:ring-slate-900 shadow-xs flex items-center justify-center"
                      >
                        {tab.badge > 9 ? '9+' : tab.badge}
                      </motion.span>
                    )}
                  </motion.div>

                  <span
                    className={`text-[10px] sm:text-[11.5px] mt-0.5 tracking-tight transition-transform duration-150 whitespace-nowrap pointer-events-none ${
                      isHighlighted
                        ? 'font-black text-white scale-[1.04]'
                        : 'font-extrabold'
                    }`}
                  >
                    {tab.label}
                  </span>
                </div>
              </motion.button>
            );
          })}
        </nav>
      </div>
    </>
  );
});
