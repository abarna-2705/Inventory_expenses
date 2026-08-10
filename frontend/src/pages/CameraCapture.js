import React, { useRef, useState, useEffect, useCallback } from "react";
import { FiCamera, FiX, FiRotateCcw, FiCheck, FiZap, FiZapOff, FiTrash2 } from "react-icons/fi";

/**
 * CameraCapture
 * ---------------------------------------------------------
 * Live document scanner: camera preview -> edge/quad detection ->
 * auto-capture on stability -> perspective-corrected still ->
 * Retake / Remove / Use Photo.
 *
 * Props:
 *  - open: boolean            controls visibility (mount/unmount)
 *  - onClose: () => void      called when user closes without using a photo
 *  - onCapture: (file: File) => void   called with the final processed image
 *  - autoCapture: boolean     default true. If false, only manual shutter works.
 *
 * Usage:
 *  <CameraCapture
 *    open={showCamera}
 *    onClose={() => setShowCamera(false)}
 *    onCapture={(file) => { handleAddMoreFiles([file]); setShowCamera(false); }}
 *  />
 */

const OPENCV_SRC = "https://cdn.jsdelivr.net/npm/@techstark/opencv-js@4.9.0-release.3/build/opencv.js";
// NOTE: for production inside an APK/WebView, self-host this file instead of
// relying on an external CDN — see integration notes below.

let openCvLoadingPromise = null;
function loadOpenCv() {
    if (window.cv && window.cv.Mat) return Promise.resolve(window.cv);
    if (openCvLoadingPromise) return openCvLoadingPromise;

    openCvLoadingPromise = new Promise((resolve, reject) => {
        const checkExisting = document.querySelector(`script[src="${OPENCV_SRC}"]`);
        if (!checkExisting) {
            const script = document.createElement("script");
            script.src = OPENCV_SRC;
            script.async = true;
            script.onerror = () => reject(new Error("Failed to load OpenCV.js via CDN"));
            document.body.appendChild(script);
        }
        waitForRuntime(resolve, reject);
    });
    return openCvLoadingPromise;
}

function waitForRuntime(resolve, reject) {
    let attempts = 0;
    const check = setInterval(() => {
        attempts++;
        if (window.cv && window.cv.Mat) {
            clearInterval(check);
            resolve(window.cv);
        }
        // Timeout after 15 seconds (150 attempts * 100ms)
        if (attempts > 150) {
            clearInterval(check);
            reject(new Error("OpenCV runtime took too long to initialize"));
        }
    }, 100);
}

const DETECT_WIDTH = 320; // downscaled width used for detection (perf)
const STABLE_FRAMES_REQUIRED = 8; // consecutive good detections before auto-capture
const CORNER_DRIFT_THRESHOLD = 12; // px tolerance (at DETECT_WIDTH scale) between frames to count as "stable"

const CameraCapture = ({ open, onClose, onCapture, autoCapture = true }) => {
    const videoRef = useRef(null);
    const overlayRef = useRef(null);
    const streamRef = useRef(null);
    const rafRef = useRef(null);
    const stableCountRef = useRef(0);
    const lastQuadRef = useRef(null);
    const capturingRef = useRef(false);

    const [cvReady, setCvReady] = useState(false);
    const [cvError, setCvError] = useState(null);
    const [cameraError, setCameraError] = useState(null);
    const [detected, setDetected] = useState(false);
    const [autoOn, setAutoOn] = useState(autoCapture);
    const [capturedPreview, setCapturedPreview] = useState(null); // dataURL
    const [capturedBlob, setCapturedBlob] = useState(null);
    const [facingMode, setFacingMode] = useState("environment");

    /* ---------- Load OpenCV once ---------- */
    useEffect(() => {
        if (!open) return;
        let cancelled = false;
        loadOpenCv()
            .then(() => { if (!cancelled) setCvReady(true); })
            .catch((err) => { if (!cancelled) setCvError(err.message); });
        return () => { cancelled = true; };
    }, [open]);

    /* ---------- Start / stop camera stream ---------- */
    const startStream = useCallback(async () => {
        try {
            setCameraError(null);
            const constraints = {
                video: {
                    facingMode: { ideal: facingMode },
                    width: { ideal: 1280 },
                    height: { ideal: 1280 },
                },
                audio: false,
            };
            const stream = await navigator.mediaDevices.getUserMedia(constraints);
            streamRef.current = stream;
            if (videoRef.current) {
                videoRef.current.srcObject = stream;
                await videoRef.current.play();
            }
        } catch (err) {
            console.error("Camera access error:", err);
            setCameraError(
                err.name === "NotAllowedError"
                    ? "Camera permission denied. Please allow camera access."
                    : "Unable to access camera. Ensure the page is served over HTTPS."
            );
        }
    }, [facingMode]);

    const stopStream = useCallback(() => {
        if (streamRef.current) {
            streamRef.current.getTracks().forEach((t) => t.stop());
            streamRef.current = null;
        }
    }, []);

    useEffect(() => {
        if (!open) return;
        setCapturedPreview(null);
        setCapturedBlob(null);
        startStream();
        return () => stopStream();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [open, facingMode]);

    /* ---------- Detection loop ---------- */
    useEffect(() => {
        if (!open || !cvReady || capturedPreview) return;
        const cv = window.cv;
        let srcMat, graySmall, blurred, edged, hierarchy, contours;

        const tick = () => {
            const video = videoRef.current;
            const overlay = overlayRef.current;
            if (!video || !overlay || video.readyState < 2 || capturingRef.current) {
                rafRef.current = requestAnimationFrame(tick);
                return;
            }

            const vw = video.videoWidth;
            const vh = video.videoHeight;
            if (!vw || !vh) {
                rafRef.current = requestAnimationFrame(tick);
                return;
            }

            // Size overlay canvas to match displayed video box
            overlay.width = vw;
            overlay.height = vh;
            const octx = overlay.getContext("2d");
            octx.clearRect(0, 0, vw, vh);

            const scale = DETECT_WIDTH / vw;
            const dw = DETECT_WIDTH;
            const dh = Math.round(vh * scale);

            // Draw downscaled frame to a temp canvas for CV processing
            const tmp = document.createElement("canvas");
            tmp.width = dw;
            tmp.height = dh;
            tmp.getContext("2d").drawImage(video, 0, 0, dw, dh);

            try {
                srcMat = cv.imread(tmp);
                graySmall = new cv.Mat();
                cv.cvtColor(srcMat, graySmall, cv.COLOR_RGBA2GRAY);
                blurred = new cv.Mat();
                cv.GaussianBlur(graySmall, blurred, new cv.Size(5, 5), 0);
                edged = new cv.Mat();
                cv.Canny(blurred, edged, 50, 150);
                cv.dilate(edged, edged, cv.Mat.ones(3, 3, cv.CV_8U));

                contours = new cv.MatVector();
                hierarchy = new cv.Mat();
                cv.findContours(edged, contours, hierarchy, cv.RETR_LIST, cv.CHAIN_APPROX_SIMPLE);

                let bestQuad = null;
                let bestArea = 0;
                const minArea = dw * dh * 0.15; // ignore tiny contours

                for (let i = 0; i < contours.size(); i++) {
                    const cnt = contours.get(i);
                    const peri = cv.arcLength(cnt, true);
                    const approx = new cv.Mat();
                    cv.approxPolyDP(cnt, approx, 0.02 * peri, true);

                    if (approx.rows === 4) {
                        const area = Math.abs(cv.contourArea(approx));
                        if (area > bestArea && area > minArea) {
                            bestArea = area;
                            if (bestQuad) bestQuad.delete();
                            bestQuad = approx;
                        } else {
                            approx.delete();
                        }
                    } else {
                        approx.delete();
                    }
                    cnt.delete();
                }

                if (bestQuad) {
                    const pts = [];
                    for (let i = 0; i < 4; i++) {
                        pts.push({
                            x: bestQuad.intPtr(i, 0)[0] / scale,
                            y: bestQuad.intPtr(i, 0)[1] / scale,
                        });
                    }
                    bestQuad.delete();
                    drawQuad(octx, pts, "#22c55e");
                    setDetected(true);

                    // Stability check
                    if (isStable(lastQuadRef.current, pts, scale)) {
                        stableCountRef.current += 1;
                    } else {
                        stableCountRef.current = 0;
                    }
                    lastQuadRef.current = pts;

                    if (autoOn && stableCountRef.current >= STABLE_FRAMES_REQUIRED) {
                        stableCountRef.current = 0;
                        capturePhoto(pts);
                    }
                } else {
                    setDetected(false);
                    stableCountRef.current = 0;
                    lastQuadRef.current = null;
                }
            } catch (e) {
                // Non-fatal: skip this frame
            } finally {
                srcMat && srcMat.delete();
                graySmall && graySmall.delete();
                blurred && blurred.delete();
                edged && edged.delete();
                hierarchy && hierarchy.delete();
                contours && contours.delete();
            }

            rafRef.current = requestAnimationFrame(tick);
        };

        rafRef.current = requestAnimationFrame(tick);
        return () => rafRef.current && cancelAnimationFrame(rafRef.current);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [open, cvReady, autoOn, capturedPreview]);

    const isStable = (prev, curr, scale) => {
        if (!prev) return false;
        const tol = CORNER_DRIFT_THRESHOLD / scale;
        for (let i = 0; i < 4; i++) {
            const dx = prev[i].x - curr[i].x;
            const dy = prev[i].y - curr[i].y;
            if (Math.sqrt(dx * dx + dy * dy) > tol) return false;
        }
        return true;
    };

    const drawQuad = (ctx, pts, color) => {
        ctx.strokeStyle = color;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
        ctx.closePath();
        ctx.stroke();
        pts.forEach((p) => {
            ctx.fillStyle = color;
            ctx.beginPath();
            ctx.arc(p.x, p.y, 6, 0, Math.PI * 2);
            ctx.fill();
        });
    };

    /* ---------- Capture + perspective correction ---------- */
    const orderCorners = (pts) => {
        // top-left, top-right, bottom-right, bottom-left
        const sorted = [...pts].sort((a, b) => a.y - b.y);
        const top = sorted.slice(0, 2).sort((a, b) => a.x - b.x);
        const bottom = sorted.slice(2, 4).sort((a, b) => a.x - b.x);
        return [top[0], top[1], bottom[1], bottom[0]];
    };

    const capturePhoto = useCallback((quadPts) => {
        if (capturingRef.current) return;
        capturingRef.current = true;

        const video = videoRef.current;
        const vw = video.videoWidth;
        const vh = video.videoHeight;

        if (!vw || !vh) {
            capturingRef.current = false;
            alert("Camera feed is not ready or is returning a blank screen. Please wait a moment or check your camera permissions.");
            return;
        }

        const full = document.createElement("canvas");
        full.width = vw;
        full.height = vh;
        full.getContext("2d").drawImage(video, 0, 0, vw, vh);

        const cv = window.cv;
        let outFile = null;

        try {
            if (cv && quadPts && quadPts.length === 4) {
                const ordered = orderCorners(quadPts);
                const [tl, tr, br, bl] = ordered;

                const widthA = Math.hypot(br.x - bl.x, br.y - bl.y);
                const widthB = Math.hypot(tr.x - tl.x, tr.y - tl.y);
                const maxWidth = Math.max(widthA, widthB);

                const heightA = Math.hypot(tr.x - br.x, tr.y - br.y);
                const heightB = Math.hypot(tl.x - bl.x, tl.y - bl.y);
                const maxHeight = Math.max(heightA, heightB);

                const srcMat = cv.imread(full);
                const dstMat = new cv.Mat();
                const srcTri = cv.matFromArray(4, 1, cv.CV_32FC2, [
                    tl.x, tl.y, tr.x, tr.y, br.x, br.y, bl.x, bl.y,
                ]);
                const dstTri = cv.matFromArray(4, 1, cv.CV_32FC2, [
                    0, 0, maxWidth, 0, maxWidth, maxHeight, 0, maxHeight,
                ]);
                const M = cv.getPerspectiveTransform(srcTri, dstTri);
                const dsize = new cv.Size(maxWidth, maxHeight);
                cv.warpPerspective(srcMat, dstMat, M, dsize, cv.INTER_LINEAR, cv.BORDER_CONSTANT, new cv.Scalar());

                const outCanvas = document.createElement("canvas");
                outCanvas.width = maxWidth;
                outCanvas.height = maxHeight;
                cv.imshow(outCanvas, dstMat);

                srcMat.delete(); dstMat.delete(); srcTri.delete(); dstTri.delete(); M.delete();
                finalizeCanvas(outCanvas);
            } else {
                // No quad detected -> use the raw full frame
                finalizeCanvas(full);
            }
        } catch (e) {
            console.error("Perspective correction failed, falling back to raw frame:", e);
            finalizeCanvas(full);
        }

        function finalizeCanvas(canvas) {
            canvas.toBlob((blob) => {
                if (!blob) { capturingRef.current = false; return; }
                setCapturedBlob(blob);
                setCapturedPreview(canvas.toDataURL("image/jpeg", 0.92));
                capturingRef.current = false;
            }, "image/jpeg", 0.92);
        }
    }, []);

    const handleManualShutter = () => {
        capturePhoto(lastQuadRef.current);
    };

    const handleRetake = () => {
        setCapturedPreview(null);
        setCapturedBlob(null);
        stableCountRef.current = 0;
        lastQuadRef.current = null;
    };

    const handleRemove = () => {
        // Discards the captured photo entirely and closes the scanner
        setCapturedPreview(null);
        setCapturedBlob(null);
        onClose && onClose();
    };

    const handleUsePhoto = () => {
        if (!capturedBlob) return;
        const file = new File([capturedBlob], `scan-${Date.now()}.jpg`, { type: "image/jpeg" });
        onCapture && onCapture(file);
    };

    const toggleFacing = () => {
        stopStream();
        setFacingMode((f) => (f === "environment" ? "user" : "environment"));
    };

    if (!open) return null;

    return (
        <div className="fixed inset-0 z-[100000] bg-black flex flex-col">
            {/* Header */}
            <div className="flex items-center justify-between px-4 py-3 bg-black/90 text-white z-[100] relative shadow-lg">
                <button onClick={onClose} className="p-3 -ml-2 rounded-full hover:bg-white/10 active:scale-95 transition-all">
                    <FiX size={26} />
                </button>
                <span className="text-xs font-black uppercase tracking-widest">
                    {capturedPreview ? "Review Scan" : detected ? "Document Detected" : "Align Document"}
                </span>
                {!capturedPreview ? (
                    <button onClick={() => setAutoOn((a) => !a)} className="p-2 rounded-full hover:bg-white/10" title="Toggle auto-capture">
                        {autoOn ? <FiZap size={20} className="text-emerald-400" /> : <FiZapOff size={20} className="text-slate-400" />}
                    </button>
                ) : <span className="w-9" />}
            </div>

            {/* Body */}
            <div className="relative flex-1 overflow-hidden flex items-center justify-center bg-black">
                {cvError && (
                    <div className="absolute top-4 left-4 right-4 bg-amber-500/90 text-white text-xs font-bold rounded-xl p-3 z-10">
                        Edge detection unavailable ({cvError}). You can still capture manually.
                    </div>
                )}
                {cameraError && (
                    <div className="absolute inset-0 flex items-center justify-center p-8 text-center text-white">
                        <p className="font-bold">{cameraError}</p>
                    </div>
                )}

                {!capturedPreview ? (
                    <>
                        <video
                            ref={videoRef}
                            className="w-full h-full object-contain"
                            playsInline
                            muted
                            autoPlay
                        />
                        <canvas
                            ref={overlayRef}
                            className="absolute inset-0 w-full h-full object-contain pointer-events-none"
                        />
                        {!cvReady && !cvError && (
                            <div className="absolute bottom-24 left-0 right-0 text-center text-white/80 text-xs font-bold uppercase tracking-widest">
                                Loading edge detection…
                            </div>
                        )}
                        {autoOn && detected && (
                            <div className="absolute bottom-24 left-0 right-0 text-center">
                                <span className="px-4 py-1.5 bg-emerald-500/90 text-white text-[11px] font-black uppercase tracking-widest rounded-full">
                                    Hold steady — capturing…
                                </span>
                            </div>
                        )}
                    </>
                ) : (
                    <img src={capturedPreview} alt="Captured document" className="max-w-full max-h-full object-contain" />
                )}
            </div>

            {/* Footer controls */}
            <div className="bg-black/95 px-6 py-6 pb-8 z-[100] relative">
                {!capturedPreview ? (
                    <div className="flex items-center justify-center gap-10">
                        <button onClick={toggleFacing} className="p-3 rounded-full bg-white/10 text-white hover:bg-white/20 transition-all">
                            <FiRotateCcw size={22} />
                        </button>
                        <button
                            onClick={handleManualShutter}
                            className="w-20 h-20 rounded-full bg-white flex items-center justify-center shadow-2xl active:scale-90 transition-transform"
                            title="Capture manually"
                        >
                            <div className="w-16 h-16 rounded-full border-4 border-black/10 bg-white flex items-center justify-center">
                                <FiCamera size={26} className="text-black" />
                            </div>
                        </button>
                        <div className="w-11" />
                    </div>
                ) : (
                    <div className="flex items-center justify-center gap-4">
                        <button
                            onClick={handleRemove}
                            className="flex-1 max-w-[140px] h-14 rounded-2xl bg-red-500/20 text-red-400 font-black text-xs uppercase tracking-widest flex items-center justify-center gap-2 hover:bg-red-500/30 transition-all"
                        >
                            <FiTrash2 size={18} /> Remove
                        </button>
                        <button
                            onClick={handleRetake}
                            className="flex-1 max-w-[140px] h-14 rounded-2xl bg-white/10 text-white font-black text-xs uppercase tracking-widest flex items-center justify-center gap-2 hover:bg-white/20 transition-all"
                        >
                            <FiRotateCcw size={18} /> Retake
                        </button>
                        <button
                            onClick={handleUsePhoto}
                            className="flex-1 max-w-[180px] h-14 rounded-2xl bg-emerald-500 text-white font-black text-xs uppercase tracking-widest flex items-center justify-center gap-2 hover:bg-emerald-600 transition-all shadow-xl"
                        >
                            <FiCheck size={18} /> Use Photo
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
};

export default CameraCapture;
