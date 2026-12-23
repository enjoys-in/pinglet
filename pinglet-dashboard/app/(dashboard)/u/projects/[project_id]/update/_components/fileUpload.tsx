import React, { useRef, useState } from 'react';
import { Upload, X, Check } from 'lucide-react';
import { cn } from '@/lib/utils';

interface FileUploadProps {
  label: string;
  accept?: string;
  currentFile?: string | null;
  onChange: (files: FileList | null) => void;
  error?: string;
}

export const FileUpload: React.FC<FileUploadProps> = ({
  label,
  accept = "image/*",
  currentFile,
  onChange,
  error
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragActive, setDragActive] = useState(false);
  const [preview, setPreview] = useState<string | null>(currentFile || null);

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFiles(e.dataTransfer.files);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    e.preventDefault();
    if (e.target.files && e.target.files[0]) {
      handleFiles(e.target.files);
    }
  };

  const handleFiles = (files: FileList) => {
    const file = files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (e) => {
        setPreview(e.target?.result as string);
      };
      reader.readAsDataURL(file);
      onChange(files);
    }
  };

  const removeFile = () => {
    setPreview(null);
    onChange(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const inputId = React.useId();
  return (
    <div className="space-y-1.5">
      <label htmlFor={inputId} className="block text-sm font-medium leading-none">
        {label}
      </label>

      <div
        className={cn(
          'group relative rounded-lg border border-dashed p-6 transition-colors',
          dragActive
            ? 'border-primary bg-primary-soft'
            : error
            ? 'border-destructive/50 bg-destructive/5'
            : preview
            ? 'border-success/40 bg-success/5'
            : 'bg-muted/30 hover:border-primary/40 hover:bg-muted/60'
        )}
        onDragEnter={handleDrag}
        onDragLeave={handleDrag}
        onDragOver={handleDrag}
        onDrop={handleDrop}
      >
        <input
          id={inputId}
          ref={fileInputRef}
          type="file"
          accept={accept}
          onChange={handleChange}
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
        />

        {preview ? (
          <div className="relative">
            <img
              src={preview}
              alt={`${label} preview`}
              className="mx-auto max-h-36 rounded-lg object-cover shadow-sm"
            />
            <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-md bg-card/90 px-1.5 py-0.5 text-[11px] font-medium text-success shadow-xs">
              <Check className="h-3 w-3" />
              Ready
            </span>
            <button
              type="button"
              onClick={removeFile}
              aria-label={`Remove ${label}`}
              className="absolute -right-2 -top-2 z-10 rounded-full border bg-card p-1.5 text-muted-foreground shadow-sm transition-colors hover:text-destructive"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : (
          <div className="flex flex-col items-center text-center">
            <span className="flex h-10 w-10 items-center justify-center rounded-lg border bg-card text-muted-foreground shadow-xs transition-colors group-hover:text-primary">
              <Upload className="h-4 w-4" />
            </span>
            <p className="mt-3 text-sm text-muted-foreground">
              <span className="font-medium text-primary">Click to upload</span> or drag and drop
            </p>
            <p className="mt-1 text-xs text-muted-foreground">PNG, JPG, GIF up to 10MB</p>
          </div>
        )}
      </div>

      {error && <p className="text-xs font-medium text-destructive">{error}</p>}
    </div>
  );
};
