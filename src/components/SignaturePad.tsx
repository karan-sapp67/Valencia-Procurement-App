import { useRef, useState, type PointerEvent, useEffect } from "react";
import { Eraser, ImageUp, PenLine } from "lucide-react";
import type { SignatureRecord } from "../types";
import { makeId } from "../lib/utils";
import { Button } from "./ui/button";
import { Input } from "./ui/field";

export function SignaturePad({
  employeeName,
  onChange,
}: {
  employeeName: string;
  onChange: (signature: SignatureRecord | undefined) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [drawing, setDrawing] = useState(false);
  const [signature, setSignature] = useState<string>("");

  useEffect(() => {
    const syncCanvasSize = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);

      const context = canvas.getContext("2d");
      if (context) {
        context.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
    };

    syncCanvasSize();
    const observer = new ResizeObserver(syncCanvasSize);
    if (canvasRef.current) observer.observe(canvasRef.current);
    window.addEventListener("resize", syncCanvasSize);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", syncCanvasSize);
    };
  }, []);

  function getPoint(event: PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: event.clientX - rect.left,
      y: event.clientY - rect.top,
    };
  }

  function begin(event: PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const context = canvas.getContext("2d");
    const point = getPoint(event);
    context?.beginPath();
    context?.moveTo(point.x, point.y);
    setDrawing(true);
  }

  function move(event: PointerEvent<HTMLCanvasElement>) {
    if (!drawing) return;
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    const point = getPoint(event);
    if (!context) return;
    context.lineWidth = 2;
    context.lineCap = "round";
    context.strokeStyle = "#191c1e";
    context.lineTo(point.x, point.y);
    context.stroke();
  }

  function end() {
    if (!drawing) return;
    setDrawing(false);
    const dataUrl = canvasRef.current?.toDataURL("image/png") ?? "";
    setSignature(dataUrl);
    onChange({
      id: makeId("sign"),
      employeeName,
      timestamp: new Date().toISOString(),
      dataUrl,
    });
  }

  function clear() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const context = canvas.getContext("2d");
    context?.clearRect(0, 0, canvas.width, canvas.height);
    setSignature("");
    onChange(undefined);
  }

  return (
    <div className="min-w-0 space-y-3" ref={containerRef}>
      <div className="min-w-0 overflow-hidden rounded-lg border border-outline-variant bg-white p-3">
        <div className="mb-2 flex min-w-0 items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2 text-sm font-semibold">
            <PenLine className="size-4 shrink-0 text-primary" />
            <span className="truncate">Draw signature</span>
          </div>
          <Button type="button" variant="secondary" size="sm" className="shrink-0" onClick={clear}>
            <Eraser className="size-3" />
            Clear
          </Button>
        </div>
        <canvas
          ref={canvasRef}
          className="signature-canvas block h-40 w-full max-w-full touch-none rounded-md border border-dashed border-outline-variant bg-surface-bright"
          onPointerDown={begin}
          onPointerMove={move}
          onPointerUp={end}
          onPointerLeave={() => drawing && end()}
        />
      </div>
      <label className="flex min-w-0 cursor-pointer items-center justify-center gap-2 rounded-lg border border-outline-variant bg-white px-4 py-3 text-sm font-semibold text-secondary transition-colors hover:bg-surface-container-low">
        <ImageUp className="size-4 shrink-0" />
        <span className="truncate">Upload signature image</span>
        <Input
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onload = () => {
              const dataUrl = String(reader.result);
              setSignature(dataUrl);
              onChange({
                id: makeId("sign"),
                employeeName,
                timestamp: new Date().toISOString(),
                dataUrl,
              });
            };
            reader.readAsDataURL(file);
          }}
        />
      </label>
      {signature ? (
        <div className="min-w-0 rounded-lg border border-outline-variant bg-white p-3">
          <p className="mb-2 text-xs font-semibold text-secondary">Signature preview</p>
          <img src={signature} alt="Employee signature preview" className="h-20 w-full max-w-full object-contain" />
        </div>
      ) : null}
    </div>
  );
}
