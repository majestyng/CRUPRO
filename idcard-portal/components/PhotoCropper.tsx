"use client";

import { useEffect, useRef, useState } from "react";
import {
  cropRect,
  loadImage,
  MIN_PHOTO_WIDTH,
  PASSPORT_HEIGHT,
  PASSPORT_WIDTH,
  readFileAsDataUrl,
} from "@/lib/image";

type Props = {
  value: string | null;
  onChange: (dataUrl: string | null) => void;
};

export default function PhotoCropper({ value, onChange }: Props) {
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [offsetX, setOffsetX] = useState(0);
  const [offsetY, setOffsetY] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const onChangeRef = useRef(onChange);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    if (!image || !canvasRef.current) {
      return;
    }
    const canvas = canvasRef.current;
    canvas.width = PASSPORT_WIDTH;
    canvas.height = PASSPORT_HEIGHT;
    const context = canvas.getContext("2d");
    if (!context) {
      return;
    }
    const { sx, sy, sw, sh } = cropRect(image.naturalWidth, image.naturalHeight, zoom, offsetX, offsetY);
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, PASSPORT_WIDTH, PASSPORT_HEIGHT);
    context.drawImage(image, sx, sy, sw, sh, 0, 0, PASSPORT_WIDTH, PASSPORT_HEIGHT);
    onChangeRef.current(canvas.toDataURL("image/jpeg", 0.9));
  }, [image, zoom, offsetX, offsetY]);

  async function handleFile(file: File | undefined) {
    setError(null);
    if (!file) {
      return;
    }
    if (!["image/jpeg", "image/png"].includes(file.type)) {
      setError("Upload a JPG or PNG photograph.");
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setError("Photograph must be smaller than 8 MB.");
      return;
    }
    try {
      const loaded = await loadImage(await readFileAsDataUrl(file));
      if (loaded.naturalWidth < MIN_PHOTO_WIDTH) {
        setError(`Photograph is too small. Use an image at least ${MIN_PHOTO_WIDTH}px wide.`);
        return;
      }
      setZoom(1);
      setOffsetX(0);
      setOffsetY(0);
      setImage(loaded);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not read this image.");
    }
  }

  function clear() {
    setImage(null);
    setError(null);
    onChange(null);
  }

  return (
    <div className="space-y-3">
      <input
        type="file"
        accept="image/jpeg,image/png"
        onChange={(event) => handleFile(event.target.files?.[0])}
        className="block w-full text-sm text-slate-600 file:mr-3 file:rounded-md file:border-0 file:bg-emerald-700 file:px-3 file:py-2 file:font-semibold file:text-white hover:file:bg-emerald-800"
      />
      <p className="text-xs text-slate-500">
        Plain light background, face centred, recent photo. JPG or PNG, at least {MIN_PHOTO_WIDTH}px wide.
      </p>

      {error ? <p className="text-sm font-medium text-red-600">{error}</p> : null}

      {image ? (
        <div className="grid gap-4 sm:grid-cols-[160px_1fr]">
          <canvas
            ref={canvasRef}
            className="h-[213px] w-[160px] rounded-md border border-slate-300 bg-white"
          />
          <div className="space-y-3 text-sm">
            <label className="block">
              <span className="font-medium text-slate-700">Zoom</span>
              <input type="range" min={1} max={3} step={0.01} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} className="w-full" />
            </label>
            <label className="block">
              <span className="font-medium text-slate-700">Move left / right</span>
              <input type="range" min={-100} max={100} step={1} value={offsetX} onChange={(e) => setOffsetX(Number(e.target.value))} className="w-full" />
            </label>
            <label className="block">
              <span className="font-medium text-slate-700">Move up / down</span>
              <input type="range" min={-100} max={100} step={1} value={offsetY} onChange={(e) => setOffsetY(Number(e.target.value))} className="w-full" />
            </label>
            <button type="button" onClick={clear} className="text-sm font-medium text-red-600 hover:underline">
              Remove photograph
            </button>
          </div>
        </div>
      ) : value ? (
        <div className="flex items-center gap-4">
          <img src={value} alt="Current passport photograph" className="h-[160px] w-[120px] rounded-md border border-slate-300 object-cover" />
          <button type="button" onClick={clear} className="text-sm font-medium text-red-600 hover:underline">
            Remove photograph
          </button>
        </div>
      ) : null}
    </div>
  );
}
