import React, { useRef, useState } from 'react';
import { ImagePlus, Loader2, Trash2, User } from 'lucide-react';
import {
  formatFileBytes,
  optimizeAndUploadImage,
  type ImageUploadPreset,
} from '../lib/imageOptimizer.ts';
import { FastImage } from './FastImage.tsx';

interface OptimizedImageUploadProps {
  label: string;
  helperText?: string;
  value?: string;
  onChange: (nextUrl: string) => void;
  preset: ImageUploadPreset;
  variant?: 'avatar' | 'card';
  placeholderText?: string;
  onError?: (message: string) => void;
}

export function OptimizedImageUpload({
  label,
  helperText,
  value,
  onChange,
  preset,
  variant = 'card',
  placeholderText,
  onError,
}: OptimizedImageUploadProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [compressionStats, setCompressionStats] = useState<string | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);

  const handleFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setUploading(true);
    setLocalError(null);
    setCompressionStats(null);
    try {
      const result = await optimizeAndUploadImage(file, preset);
      onChange(result.url);
      setCompressionStats(
        `Optimized ${formatFileBytes(result.originalBytes)} → ${formatFileBytes(result.optimizedBytes)}`,
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not optimize photo.';
      setLocalError(msg);
      onError?.(msg);
    } finally {
      setUploading(false);
    }
  };

  const previewFrameClass =
    preset === 'avatar'
      ? 'h-16 w-16 rounded-full'
      : preset === 'logo'
        ? 'h-16 w-16 rounded-xl bg-white'
        : preset === 'banner'
          ? 'h-20 w-36 rounded-xl'
          : 'h-20 w-24 rounded-xl';

  const imgFitClass =
    preset === 'logo'
      ? 'h-full w-full object-contain p-1.5'
      : 'h-full w-full object-cover';

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-slate-600">{label}</span>
        {compressionStats && (
          <span className="text-[11px] font-semibold text-emerald-700">{compressionStats}</span>
        )}
      </div>

      <div className="flex items-center gap-3.5">
        <div
          className={`shrink-0 overflow-hidden border border-slate-200 bg-[#F4F6F9] ${previewFrameClass}`}
        >
          <FastImage
            src={value}
            alt={label}
            className={imgFitClass}
            wrapperClassName="h-full w-full"
            priority
            fallback={
              <div className="flex h-full w-full items-center justify-center text-slate-400">
                {variant === 'avatar' ? (
                  <User className="h-6 w-6" />
                ) : (
                  <ImagePlus className="h-5 w-5" />
                )}
              </div>
            }
          />
        </div>

        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={inputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              onChange={(e) => void handleFilePick(e)}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              disabled={uploading}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 transition hover:border-[#1D4ED8] hover:text-[#1D4ED8] disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              {uploading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <ImagePlus className="h-3.5 w-3.5" />
              )}
              {uploading ? 'Optimizing…' : value ? 'Replace Photo' : 'Upload Photo'}
            </button>

            {value && (
              <button
                type="button"
                onClick={() => {
                  onChange('');
                  setCompressionStats(null);
                  setLocalError(null);
                }}
                className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-red-200 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 whitespace-nowrap shrink-0"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Remove
              </button>
            )}
          </div>

          {(helperText || placeholderText || localError) && (
            <p className={`text-[11px] leading-relaxed ${localError ? 'text-red-600' : 'text-slate-500'}`}>
              {localError || helperText || placeholderText}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
