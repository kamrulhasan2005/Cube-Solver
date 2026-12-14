import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CameraOff,
  Check,
  CheckCircle2,
  ImagePlus,
  Palette,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { CubeState, FaceName, StickerColor } from '../types/cube';
import {
  COLOR_META,
  createSolvedState,
  FACES,
  FACE_NAMES_BN,
  FACE_NAMES_EN,
  SOLVED_FACE_COLOR,
} from '../engine/cubeState';
import { sampleCubeFaceFromCanvas } from '../engine/colorDetection';
import { validateCubeState } from '../engine/cubeValidation';
import { useAppStore } from '../store/useAppStore';
import { translations } from '../i18n/translations';

const PALETTE: StickerColor[] = ['W', 'Y', 'R', 'O', 'G', 'B'];

const FACE_ORIENTATION_GUIDE: Record<FaceName, { en: string; bn: string }> = {
  U: { en: 'Top face (White center) · Front edge facing Green', bn: 'উপরের দিক (সাদা সেন্টার) · নিচের দিকে সবুজ রাখুন' },
  R: { en: 'Right face (Red center) · Left edge facing Green', bn: 'ডান দিক (লাল সেন্টার) · বামে সবুজ রাখুন' },
  F: { en: 'Front face (Green center) · Top edge facing White', bn: 'সামনের দিক (সবুজ সেন্টার) · উপরে সাদা রাখুন' },
  D: { en: 'Bottom face (Yellow center) · Top edge facing Green', bn: 'নিচের দিক (হলুদ সেন্টার) · উপরে সবুজ রাখুন' },
  L: { en: 'Left face (Orange center) · Right edge facing Green', bn: 'বাম দিক (কমলা সেন্টার) · ডানে সবুজ রাখুন' },
  B: { en: 'Back face (Blue center) · Top edge facing White', bn: 'পেছনের দিক (নীল সেন্টার) · উপরে সাদা রাখুন' },
};

export const CameraScanner: React.FC = () => {
  const { cubeSize, applyFullState, setActiveTab, runValidation, settings } = useAppStore();
  const lang = settings.language;
  const t = translations[lang];
  const isDark = settings.theme === 'dark';

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);

  const [activeFaceIdx, setActiveFaceIdx] = useState(0);
  const activeFace: FaceName = FACES[activeFaceIdx];

  const [draftState, setDraftState] = useState<CubeState>(() => createSolvedState(cubeSize));
  const [detectedGrid, setDetectedGrid] = useState<StickerColor[] | null>(null);
  const [confirmedFaces, setConfirmedFaces] = useState<Set<FaceName>>(() => new Set());
  const [correctionColor, setCorrectionColor] = useState<StickerColor>('G');
  const [validationMsg, setValidationMsg] = useState<{ valid: boolean; lines: string[] } | null>(null);

  // Reset draft whenever cubeSize changes
  useEffect(() => {
    setDraftState(createSolvedState(cubeSize));
    setDetectedGrid(null);
    setConfirmedFaces(new Set());
    setActiveFaceIdx(0);
    setValidationMsg(null);
  }, [cubeSize]);

  // Stop camera on unmount
  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((tr) => tr.stop());
        streamRef.current = null;
      }
    };
  }, []);

  const startCamera = async () => {
    setCameraError(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError(t.scanner.cameraUnavailable);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 720 }, height: { ideal: 720 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraActive(true);
    } catch {
      setCameraError(t.scanner.cameraUnavailable);
      setCameraActive(false);
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((tr) => tr.stop());
      streamRef.current = null;
    }
    if (videoRef.current) videoRef.current.srcObject = null;
    setCameraActive(false);
  };

  const captureFromVideo = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || !cameraActive) return;

    const vw = video.videoWidth || 640;
    const vh = video.videoHeight || 480;
    canvas.width = vw;
    canvas.height = vh;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, vw, vh);

    const sampled = sampleCubeFaceFromCanvas(canvas, cubeSize, 0.68);
    setDetectedGrid(sampled.colors);
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(img, 0, 0);
      const sampled = sampleCubeFaceFromCanvas(canvas, cubeSize, 0.72);
      setDetectedGrid(sampled.colors);
      URL.revokeObjectURL(url);
    };
    img.src = url;
    e.target.value = '';
  };

  const handleCellCorrect = (idx: number) => {
    if (!detectedGrid) return;
    const updated = [...detectedGrid];
    updated[idx] = correctionColor;
    setDetectedGrid(updated);
  };

  const confirmCurrentFace = () => {
    if (!detectedGrid) return;
    const nextDraft: CubeState = {
      ...draftState,
      [activeFace]: [...detectedGrid],
    };
    setDraftState(nextDraft);
    const nextConfirmed = new Set(confirmedFaces);
    nextConfirmed.add(activeFace);
    setConfirmedFaces(nextConfirmed);
    setDetectedGrid(null);
    setValidationMsg(null);

    if (activeFaceIdx < FACES.length - 1) {
      setActiveFaceIdx(activeFaceIdx + 1);
    }
  };

  const validateAndTransfer = () => {
    if (confirmedFaces.size < 6) {
      setValidationMsg({
        valid: false,
        lines: [
          lang === 'bn'
            ? `এখনো ${6 - confirmedFaces.size}টি দিক স্ক্যান করা বাকি আছে। সব ৬টি দিক নিশ্চিত করুন।`
            : `Please scan and confirm all 6 faces first (${confirmedFaces.size}/6 confirmed).`,
        ],
      });
      return;
    }

    const res = validateCubeState(draftState, cubeSize);
    if (!res.valid) {
      setValidationMsg({
        valid: false,
        lines: lang === 'bn' ? res.errorsBn : res.errors,
      });
      return;
    }

    applyFullState(draftState);
    runValidation();
    stopCamera();
    setActiveTab('solver');
  };

  const targetFaceColor = SOLVED_FACE_COLOR[activeFace];

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      <div
        className={`rounded-2xl border p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4 ${
          isDark ? 'bg-[#111c33] border-[#253659]' : 'bg-white border-slate-200 shadow-sm'
        }`}
      >
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold flex items-center gap-2">
            <Camera className="w-6 h-6 text-sky-400" />
            <span>{t.scanner.title}</span>
            <span className="px-2 py-0.5 text-xs rounded-lg bg-sky-500/15 text-sky-400 border border-sky-500/30">
              {cubeSize}×{cubeSize}
            </span>
          </h1>
          <p className={`text-xs sm:text-sm mt-1 ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
            {t.scanner.subtitle}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setActiveTab('solver')}
          className={`px-4 py-2 rounded-xl text-xs font-semibold border flex items-center gap-1.5 transition ${
            isDark ? 'border-[#334b78] hover:bg-[#192847]' : 'border-slate-300 hover:bg-slate-100'
          }`}
        >
          <Palette className="w-4 h-4 text-rose-400" />
          <span>{t.scanner.fallbackManual}</span>
        </button>
      </div>

      {/* Face Stepper Pills */}
      <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
        {FACES.map((face, idx) => {
          const done = confirmedFaces.has(face);
          const active = idx === activeFaceIdx;
          const color = SOLVED_FACE_COLOR[face];
          return (
            <button
              key={face}
              type="button"
              onClick={() => {
                setActiveFaceIdx(idx);
                setDetectedGrid(confirmedFaces.has(face) ? [...draftState[face]] : null);
              }}
              className={`p-2.5 rounded-2xl border text-left transition flex items-center justify-between ${
                active
                  ? 'border-sky-500 bg-sky-500/15 ring-2 ring-sky-500/30'
                  : done
                  ? 'border-emerald-500/40 bg-emerald-500/10'
                  : isDark
                  ? 'border-[#253659] bg-[#111c33]'
                  : 'border-slate-200 bg-white'
              }`}
            >
              <div className="flex items-center gap-2">
                <span
                  className="w-4 h-4 rounded-md border border-black/20 shrink-0"
                  style={{ backgroundColor: COLOR_META[color].hex }}
                />
                <span className="text-xs font-bold">{face}</span>
              </div>
              {done && <Check className="w-3.5 h-3.5 text-emerald-400" />}
            </button>
          );
        })}
      </div>

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Camera Feed + Overlay */}
        <div
          className={`lg:col-span-7 rounded-2xl border p-5 space-y-4 ${
            isDark ? 'bg-[#111c33] border-[#253659]' : 'bg-white border-slate-200 shadow-sm'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-sm font-bold flex items-center gap-2">
                <span
                  className="w-3.5 h-3.5 rounded-sm border border-black/25 inline-block"
                  style={{ backgroundColor: COLOR_META[targetFaceColor].hex }}
                />
                <span>
                  {lang === 'bn' ? FACE_NAMES_BN[activeFace] : FACE_NAMES_EN[activeFace]}
                </span>
              </div>
              <p className="text-xs text-slate-300 mt-0.5">
                {lang === 'bn' ? FACE_ORIENTATION_GUIDE[activeFace].bn : FACE_ORIENTATION_GUIDE[activeFace].en}
              </p>
            </div>
          </div>

          {cameraError && (
            <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{cameraError}</span>
            </div>
          )}

          {/* Video Container with N×N Overlay Grid */}
          <div className="relative aspect-square max-h-[380px] mx-auto rounded-2xl overflow-hidden bg-[#0f172a] border border-[#253659] flex items-center justify-center">
            <video
              ref={videoRef}
              playsInline
              muted
              className={`w-full h-full object-cover ${cameraActive ? 'block' : 'hidden'}`}
            />
            {!cameraActive && (
              <div className="text-center p-6 space-y-3">
                <CameraOff className="w-10 h-10 text-slate-600 mx-auto" />
                <p className="text-xs text-slate-300 max-w-xs mx-auto">{t.scanner.guideHint}</p>
              </div>
            )}

            {/* Overlay Grid */}
            <div
              className="absolute pointer-events-none border-2 border-sky-400/90 rounded-xl shadow-[0_0_0_9999px_rgba(2,6,23,0.45)] grid gap-1 p-1"
              style={{
                width: '68%',
                height: '68%',
                gridTemplateColumns: `repeat(${cubeSize}, minmax(0, 1fr))`,
              }}
            >
              {Array.from({ length: cubeSize * cubeSize }).map((_, idx) => (
                <div
                  key={idx}
                  className="border border-white/60 rounded-sm flex items-center justify-center"
                >
                  {(cubeSize === 3 || cubeSize === 5) &&
                    idx === Math.floor((cubeSize * cubeSize) / 2) && (
                      <span
                        className="w-3 h-3 rounded-full border border-white shadow"
                        style={{ backgroundColor: COLOR_META[targetFaceColor].hex }}
                      />
                    )}
                </div>
              ))}
            </div>
          </div>

          <canvas ref={canvasRef} className="hidden" />
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handlePhotoUpload}
            className="hidden"
          />

          {/* Camera & Upload Controls */}
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            {!cameraActive ? (
              <button
                type="button"
                onClick={startCamera}
                className="px-4 py-2.5 rounded-xl bg-sky-600 text-white text-xs font-bold hover:bg-sky-500 transition flex items-center gap-1.5"
              >
                <Camera className="w-4 h-4" />
                <span>{t.scanner.startCamera}</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={captureFromVideo}
                  className="px-5 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-500 transition flex items-center gap-1.5"
                >
                  <Camera className="w-4 h-4" />
                  <span>{t.scanner.captureFace}</span>
                </button>
                <button
                  type="button"
                  onClick={stopCamera}
                  className="px-4 py-2.5 rounded-xl bg-rose-600/20 text-rose-400 border border-rose-500/30 text-xs font-bold hover:bg-rose-600/30 transition"
                >
                  {t.scanner.stopCamera}
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className={`px-4 py-2.5 rounded-xl border text-xs font-bold transition flex items-center gap-1.5 ${
                isDark
                  ? 'border-[#334b78] bg-[#0f172a] text-slate-100 hover:bg-[#192847]'
                  : 'border-slate-300 bg-slate-100 text-slate-800 hover:bg-slate-200'
              }`}
            >
              <ImagePlus className="w-4 h-4 text-indigo-400" />
              <span>{t.scanner.uploadPhoto}</span>
            </button>
          </div>
        </div>

        {/* Detected Grid + Manual Correction + Final Validation */}
        <div
          className={`lg:col-span-5 rounded-2xl border p-5 space-y-5 ${
            isDark ? 'bg-[#111c33] border-[#253659]' : 'bg-white border-slate-200 shadow-sm'
          }`}
        >
          <div className="space-y-1">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-300">
              {t.scanner.detectedGrid} ({activeFace})
            </h2>
            <p className="text-xs text-slate-300">{t.scanner.manualCorrectionHint}</p>
          </div>

          {/* Correction Palette */}
          <div className="grid grid-cols-6 gap-1.5">
            {PALETTE.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCorrectionColor(c)}
                className={`h-9 rounded-xl border transition ${
                  correctionColor === c ? 'ring-2 ring-blue-500 scale-105' : 'opacity-85 hover:opacity-100'
                }`}
                style={{
                  backgroundColor: COLOR_META[c].hex,
                  borderColor: c === 'W' ? '#CBD5E1' : 'rgba(0,0,0,0.25)',
                }}
                title={COLOR_META[c].name}
              />
            ))}
          </div>

          {detectedGrid ? (
            <div className="space-y-4">
              <div
                className="grid gap-1.5 max-w-[240px] mx-auto"
                style={{ gridTemplateColumns: `repeat(${cubeSize}, minmax(0, 1fr))` }}
              >
                {detectedGrid.map((col, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleCellCorrect(idx)}
                    className="aspect-square rounded-lg border shadow-sm hover:scale-105 transition"
                    style={{
                      backgroundColor: COLOR_META[col].hex,
                      borderColor: col === 'W' ? '#CBD5E1' : 'rgba(0,0,0,0.25)',
                    }}
                  />
                ))}
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setDetectedGrid(null)}
                  className={`py-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 ${
                    isDark ? 'border-[#334b78] hover:bg-[#192847]' : 'border-slate-300 hover:bg-slate-100'
                  }`}
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>{t.scanner.retakeFace}</span>
                </button>
                <button
                  type="button"
                  onClick={confirmCurrentFace}
                  className="py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-500 transition flex items-center justify-center gap-1.5"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{t.scanner.confirmFace}</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="py-10 text-center text-xs text-slate-300 border border-dashed border-[#334b78] rounded-2xl">
              {lang === 'bn'
                ? 'ছবি তুলুন অথবা ফটো আপলোড করুন — শনাক্ত করা রঙ এখানে দেখাবে।'
                : 'Capture from camera or upload a face photo to inspect detected sticker colors.'}
            </div>
          )}

          {/* Scanned Progress & Final Transfer */}
          <div className="pt-2 border-t border-[#253659] space-y-3">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span>{t.scanner.scannedFaces}</span>
              <span className="text-sky-400">{confirmedFaces.size} / 6</span>
            </div>

            {validationMsg && (
              <div
                className={`p-3 rounded-xl border text-xs space-y-1 ${
                  validationMsg.valid
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                    : 'bg-rose-500/10 border-rose-500/30 text-rose-400'
                }`}
              >
                {validationMsg.lines.map((line, i) => (
                  <p key={i}>{line}</p>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={validateAndTransfer}
              className="w-full py-3 rounded-2xl font-bold text-sm bg-blue-600 text-white shadow-lg hover:brightness-110 transition flex items-center justify-center gap-2"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>{t.scanner.sendToSolver}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
