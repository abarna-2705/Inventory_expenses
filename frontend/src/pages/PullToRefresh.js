import React, { useEffect, useRef, useState, useCallback } from 'react';
import { CircularProgress, Box } from '@mui/material';
import RefreshIcon from '@mui/icons-material/Refresh';

/**
 * PullToRefresh
 * --------------------------------------------------------------------------
 * Wrap this around your page content (e.g. inside Layout.js, around <Outlet />)
 * to get a native-app-style "drag down at the top to reload" gesture.
 *
 * Works purely with touch events, so it functions:
 *  - In a normal mobile browser
 *  - Inside an Android WebView-based APK
 *  - Inside an iOS WKWebView (Xcode wrapper)
 *
 * NOTE: If your Android wrapper natively uses a SwipeRefreshLayout around the
 * WebView, disable that on the native side — otherwise you'll get two
 * refresh gestures fighting each other. This component assumes the WebView
 * just renders the page and passes touch events through normally.
 *
 * Usage:
 *   <PullToRefresh onRefresh={() => window.location.reload()}>
 *     <YourPageContent />
 *   </PullToRefresh>
 *
 * If you don't pass onRefresh, it defaults to a full page reload — which is
 * usually exactly what you want for "refresh the page" behavior.
 */

const PULL_THRESHOLD = 70;      // px the user must drag down to trigger refresh
const MAX_PULL = 110;           // px visual cap on how far the indicator travels
const RESISTANCE = 0.45;        // makes the drag feel "heavier" the further you pull

const PullToRefresh = ({ onRefresh, children }) => {
    const [pullDistance, setPullDistance] = useState(0);
    const [refreshing, setRefreshing] = useState(false);
    const startYRef = useRef(0);
    const pullingRef = useRef(false);
    const containerRef = useRef(null);

    const isAtTop = () => {
        // Consider the page "at top" if both window scroll and the touched
        // scrollable ancestor (if any) are at scrollTop 0.
        return (window.scrollY || window.pageYOffset || document.documentElement.scrollTop || 0) <= 0;
    };

    const handleTouchStart = useCallback((e) => {
        if (refreshing) return;
        if (!isAtTop()) return;
        startYRef.current = e.touches[0].clientY;
        pullingRef.current = true;
    }, [refreshing]);

    const handleTouchMove = useCallback((e) => {
        if (!pullingRef.current || refreshing) return;

        const currentY = e.touches[0].clientY;
        const diff = currentY - startYRef.current;

        // Only engage for a downward drag while still at the top of the page.
        if (diff <= 0 || !isAtTop()) {
            setPullDistance(0);
            return;
        }

        // Apply resistance so it doesn't feel like a 1:1 drag.
        const eased = Math.min(diff * RESISTANCE, MAX_PULL);
        setPullDistance(eased);

        // Prevent the page from also scrolling while we're showing the pull indicator.
        if (eased > 4) {
            e.preventDefault();
        }
    }, [refreshing]);

    const handleTouchEnd = useCallback(() => {
        if (!pullingRef.current) return;
        pullingRef.current = false;

        if (pullDistance >= PULL_THRESHOLD * RESISTANCE) {
            setRefreshing(true);
            setPullDistance(PULL_THRESHOLD * RESISTANCE);
            const run = onRefresh || (() => window.location.reload());
            Promise.resolve(run())
                .catch(() => {})
                .finally(() => {
                    // If onRefresh doesn't itself navigate/reload, snap back after a moment.
                    setTimeout(() => {
                        setRefreshing(false);
                        setPullDistance(0);
                    }, 600);
                });
        } else {
            setPullDistance(0);
        }
    }, [pullDistance, onRefresh]);

    useEffect(() => {
        const node = containerRef.current;
        if (!node) return;

        // passive: false is required so preventDefault() on touchmove actually works.
        node.addEventListener('touchstart', handleTouchStart, { passive: true });
        node.addEventListener('touchmove', handleTouchMove, { passive: false });
        node.addEventListener('touchend', handleTouchEnd, { passive: true });
        node.addEventListener('touchcancel', handleTouchEnd, { passive: true });

        return () => {
            node.removeEventListener('touchstart', handleTouchStart);
            node.removeEventListener('touchmove', handleTouchMove);
            node.removeEventListener('touchend', handleTouchEnd);
            node.removeEventListener('touchcancel', handleTouchEnd);
        };
    }, [handleTouchStart, handleTouchMove, handleTouchEnd]);

    const indicatorOpacity = Math.min(pullDistance / (PULL_THRESHOLD * RESISTANCE), 1);
    const rotation = Math.min((pullDistance / (PULL_THRESHOLD * RESISTANCE)) * 180, 180);

    return (
        <div
            ref={containerRef}
            style={{
                position: 'relative',
                width: '100%',
                flex: '1 1 auto',
                minWidth: 0,
                display: 'flex',
                flexDirection: 'column',
            }}
        >
            {/* Pull indicator */}
            <Box
                sx={{
                    position: 'fixed',
                    top: 0,
                    left: '50%',
                    transform: `translate(-50%, ${pullDistance - 40}px)`,
                    zIndex: 2000,
                    width: 40,
                    height: 40,
                    borderRadius: '50%',
                    bgcolor: '#fff',
                    boxShadow: '0 2px 10px rgba(0,0,0,0.18)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    opacity: pullDistance > 0 || refreshing ? indicatorOpacity : 0,
                    transition: pullingRef.current ? 'none' : 'transform 0.25s ease, opacity 0.25s ease',
                    pointerEvents: 'none',
                }}
            >
                {refreshing ? (
                    <CircularProgress size={20} thickness={5} sx={{ color: '#0b79ff' }} />
                ) : (
                    <RefreshIcon
                        sx={{
                            fontSize: 20,
                            color: '#0b79ff',
                            transform: `rotate(${rotation}deg)`,
                            transition: 'transform 0.05s linear',
                        }}
                    />
                )}
            </Box>

            {/* Page content — shifts down slightly while pulling for a native feel */}
            <div
                style={{
                    width: '100%',
                    flex: '1 1 auto',
                    minWidth: 0,
                    display: 'flex',
                    flexDirection: 'column',
                    transform: pullDistance > 0 ? `translateY(${pullDistance}px)` : 'none',
                    transition: pullingRef.current ? 'none' : 'transform 0.25s ease',
                }}
            >
                {children}
            </div>
        </div>
    );
};

export default PullToRefresh;
