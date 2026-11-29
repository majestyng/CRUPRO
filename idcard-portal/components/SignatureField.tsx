"use client";

import { useRef, useState } from "react";
import { loadImage, readFileAsDataUrl, removeLightBackground } from "@/lib/image";

type Props = {
  value: string | null;
  onChange: (dataUrl: string | null) => void;
};

const WIDTH = 800;
const HEIGHT = 260;

export default function SignatureField({ value, onChange }: Props) {
  const [mode, setMode] = useState<"draw" | "upload">("draw");
  const [error, setError] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const last = useRef<{ x: number; y: number } | null>(null);

  function position(event: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current as HTMLCanvasElement;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) * canvas.width) / rect.width,
      y: ((event.clientY - rect.top) * canvas.height) / rect.height,
    };
  }

  function handlePointerDown(event: React.PointerEvent<HTMLCanvasElement>) {
    event.currentTarget.setPointerCapture(event.pointerId);
    drawing.current = true;
    last.current = position(event);
  }

  function handlePointerMove(event: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawing.current || !last.current || !canvasRef.current) {
      return;
    }
    const context = canvasRef.current.getContext("2d");
    if (!context) {
      return;
    }
    const point = position(event);
    context.lineCap = "round";
    context.lineJoin = "round";
    context.lineWidth = 3.5;
    context.strokeStyle = "#111827";
    context.beginPath();
    context.moveTo(last.current.x, last.current.y);
    context.lineTo(point.x, point.y);
    context.stroke();
    last.current = point;
  }

  function handlePointerUp() {
    if (!drawing.current || !canvasRef.current) {
      return;
    }
    drawing.current = false;
    last.current = null;
    onChange(canvasRef.current.toDataURL("image/png"));
  }

  function clearCanvas() {
    const canvas = canvasRef.current;
    canvas?.getContext("2d")?.clearRect(0, 0, WIDTH, HEIGHT);
    onChange(null);
  }

  async function handleUpload(file: File | undefined) {
    setError(null);
    if (!file) {
      return;
    }
    if (!["image/jpeg", "image/png"].includes(file.type)) {
      setError("Upload a JPG or PNG image of your signature.");
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      setError("Signature image must be smaller than 4 MB.");
      return;
    }
    try {
      const image = await loadImage(await readFileAsDataUrl(file));
      const canvas = canvasRef.current;
      const context = canvas?.getContext("2d");
      if (!canvas || !context) {
        return;
      }
      const scale = Math.min(WIDTH / image.naturalWidth, HEIGHT / image.naturalHeight, 1);
      const width = Math.round(image.naturalWidth * scale);
      const height = Math.round(image.naturalHeight * scale);
      canvas.width = WIDTH;
      canvas.height = HEIGHT;
      context.clearRect(0, 0, WIDTH, HEIGHT);
      context.drawImage(image, 0, 0, width, height);
      const pixels = context.getImageData(0, 0, WIDTH, HEIGHT);
      removeLightBackground(pixels);
      context.clearRect(0, 0, WIDTH, HEIGHT);
      context.putImageData(pixels, 0, 0);
      onChange(canvas.toDataURL("image/png"));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not read this image.");
    }
  }

  return (
    <div className="space-y-3">
      <div className="inline-flex rounded-md border border-slate-300 p-0.5 text-sm">
        {(["draw", "upload"] as const).map((option) => (
          <button
            key={option}
            type="button"
            onClick={() => setMode(option)}
            className={`rounded px-3 py-1.5 font-medium ${mode === option ? "bg-emerald-700 text-white" : "text-slate-600"}`}
          >
            {option === "draw" ? "Draw signature" : "Upload image"}
          </button>
        ))}
      </div>

      {mode === "upload" ? (
        <div className="space-y-2">
          <input
            type="file"
            accept="image/jpeg,image/png"
            onChange={(event) => handleUpload(event.target.files?.[0])}
            className="block w-full text-sm text-slate-600 file:mr-3 file:rounded-md file:border-0 file:bg-emerald-700 file:px-3 file:py-2 file:font-semibold file:text-white hover:file:bg-emerald-800"
          />
          <p className="text-xs text-slate-500">
            Sign on plain white paper and photograph it. The white background is removed automatically.
          </p>
        </div>
      ) : (
        <p className="text-xs text-slate-500">Sign inside the box with your mouse or finger.</p>
      )}

      <canvas
        ref={canvasRef}
        width={WIDTH}
        height={HEIGHT}
        onPointerDown={mode === "draw" ? handlePointerDown : undefined}
        onPointerMove={mode === "draw" ? handlePointerMove : undefined}
        onPointerUp={mode === "draw" ? handlePointerUp : undefined}
        onPointerLeave={mode === "draw" ? handlePointerUp : undefined}
        className="w-full touch-none rounded-md border border-dashed border-slate-400 bg-[linear-gradient(45deg,#f1f5f9_25%,transparent_25%),linear-gradient(-45deg,#f1f5f9_25%,transparent_25%)] bg-[length:16px_16px]"
        style={{ aspectRatio: `${WIDTH} / ${HEIGHT}` }}
      />

      <div className="flex items-center gap-4 text-sm">
        <button type="button" onClick={clearCanvas} className="font-medium text-slate-600 hover:underline">
          Clear
        </button>
        {value ? <span className="font-medium text-emerald-700">Signature captured</span> : <span className="text-slate-500">No signature yet</span>}
      </div>

      {error ? <p className="text-sm font-medium text-red-600">{error}</p> : null}
    </div>
  );
}
