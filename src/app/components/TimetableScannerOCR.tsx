/**
 * TimetableScannerOCR
 * Processes timetable images locally using PaddleOCR and opens the editable preview.
 */

import React, { useState, useRef, useCallback } from 'react';
import {
  Upload,
  X,
  Loader2,
  Scan,
  RotateCcw,
  ImageIcon,
  AlertCircle,
} from 'lucide-react';
import { Button } from './Button';
import { toast } from 'sonner';
import { DayId, SubjectV2, ClassEntry } from '@/types';
import {
  TimetableEditablePreview,
  EditableTimetableData,
  FinalTimetableData,
} from './TimetableEditablePreview';
import { validateImageFile } from '@/utils/imageValidation';
import {
  getImageData,
  reconstructTimetable,
} from '@/utils/timetableReconstruction';

import { recognizeTimetableImage } from '@/utils/paddleOcrService';

export interface ScannedTimetableResult {
  days: Record<DayId, { totalPeriods: number }>;
  subjects: SubjectV2[];
  timetable: Record<DayId, ClassEntry[]>;
}

interface TimetableScannerOCRProps {
  onScanComplete: (data: ScannedTimetableResult) => void;
  onClose: () => void;
  existingSubjects: SubjectV2[];
}

type ProcessingStage = 'idle' | 'processing' | 'preview' | 'error';

export const TimetableScannerOCR: React.FC<TimetableScannerOCRProps> = ({
  onScanComplete,
  onClose,
  existingSubjects,
}) => {
  const [stage, setStage] = useState<ProcessingStage>('idle');
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [statusText, setStatusText] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [parsedData, setParsedData] = useState<EditableTimetableData | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadSelectedFile = useCallback((file: File) => {
    const error = validateImageFile(file);

    if (error) {
      toast.error(error.message);
      return;
    }

    const reader = new FileReader();

    reader.onload = (event: ProgressEvent<FileReader>) => {
      const result = event.target?.result;

      if (typeof result !== 'string') {
        toast.error('Could not read the selected image.');
        return;
      }

      setImagePreview(result);
      setSelectedFile(file);
      setStage('idle');
      setErrorMessage(null);
      setParsedData(null);
      setStatusText('');
    };

    reader.onerror = () => {
      toast.error('Failed to read the selected image.');
    };

    reader.readAsDataURL(file);
  }, []);

  const handleFileSelect = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      if (file) loadSelectedFile(file);
    },
    [loadSelectedFile]
  );

  const handleDrop = useCallback(
    (event: React.DragEvent<HTMLDivElement>) => {
      event.preventDefault();
      const file = event.dataTransfer.files[0];
      if (file) loadSelectedFile(file);
    },
    [loadSelectedFile]
  );

  const handleDragOver = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
  };

  const processImage = useCallback(async () => {
    if (!selectedFile) {
      toast.error('Please select a timetable image first.');
      return;
    }

    setStage('processing');
    setStatusText('Loading PaddleOCR and recognizing timetable text...');
    setErrorMessage(null);

    try {
      const ocrResult = await recognizeTimetableImage(selectedFile);

      console.log('[PaddleOCR] Recognition result:', {
        image: ocrResult.image,
        metrics: ocrResult.metrics,
        runtime: ocrResult.runtime,
        recognizedItems: ocrResult.items,
      });

      setStatusText('Preparing image data for reconstruction...');

const imageData = await getImageData(selectedFile);

setStatusText('Reconstructing timetable rows and periods...');

const editableData = reconstructTimetable(ocrResult, imageData);

      console.log('[PaddleOCR] Reconstructed editable timetable:', editableData);

      setParsedData(editableData);
      setStage('preview');

      const subjectCount = editableData.subjects.length;
      const periodCount = Object.values(editableData.days).reduce(
        (total, day) => total + day.totalPeriods,
        0
      );

      toast.success(
        `Detected ${subjectCount} subjects across ${periodCount} timetable periods. Please review the results.`
      );
    } catch (error) {
      console.error('[PaddleOCR] Timetable processing failed:', error);

      const message =
        error instanceof Error
          ? error.message
          : 'Processing failed. Please try another image.';

      setStage('error');
      setErrorMessage(message);
      toast.error('Failed to process timetable image.');
    }
  }, [selectedFile]);

  const handlePreviewConfirm = useCallback(
    (finalData: FinalTimetableData) => {
      onScanComplete(finalData);
      toast.success('Timetable ready to save!');
    },
    [onScanComplete]
  );

  const handleClear = useCallback(() => {
    setImagePreview(null);
    setSelectedFile(null);
    setStage('idle');
    setStatusText('');
    setErrorMessage(null);
    setParsedData(null);

    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }, []);

  if (stage === 'preview' && parsedData) {
    return (
      <TimetableEditablePreview
        data={parsedData}
        existingSubjects={existingSubjects}
        onConfirm={handlePreviewConfirm}
        onCancel={() => setStage('idle')}
      />
    );
  }

  const isProcessing = stage === 'processing';

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <div className="bg-bg-primary rounded-xl max-w-md w-full max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-4 border-b border-border">
          <h2 className="text-lg font-semibold text-text-primary">
            Scan Timetable (PaddleOCR)
          </h2>
          <button
            onClick={onClose}
            className="p-2 hover:bg-bg-muted rounded-lg"
            disabled={isProcessing}
          >
            <X className="w-5 h-5 text-text-muted" />
          </button>
        </div>

        <div className="p-4 space-y-4">
          {!imagePreview ? (
            <div
              onDrop={handleDrop}
              onDragOver={handleDragOver}
              className="border-2 border-dashed border-border rounded-xl p-8 text-center hover:border-text-muted transition-colors cursor-pointer"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload className="w-12 h-12 mx-auto mb-3 text-text-muted" />
              <p className="text-text-primary font-medium">Upload Timetable Image</p>
              <p className="text-sm text-text-muted mt-1">Click or drag and drop</p>
              <p className="text-xs text-text-muted mt-2">
                Supports: JPG, PNG, WEBP, BMP (max 10MB)
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="relative rounded-xl overflow-hidden border border-border">
                <img
                  src={imagePreview}
                  alt="Timetable preview"
                  className="w-full h-auto max-h-64 object-contain bg-bg-secondary"
                />
                {!isProcessing && (
                  <button
                    onClick={handleClear}
                    className="absolute top-2 right-2 p-2 bg-bg-primary/80 hover:bg-bg-primary rounded-lg"
                  >
                    <X className="w-4 h-4 text-text-primary" />
                  </button>
                )}
              </div>

              {isProcessing && (
                <div className="flex items-center gap-3 rounded-lg bg-bg-muted p-3">
                  <Loader2 className="w-5 h-5 text-accent animate-spin flex-shrink-0" />
                  <span className="text-sm text-text-secondary">{statusText}</span>
                </div>
              )}

              {stage === 'error' && errorMessage && (
                <div className="bg-danger/10 border border-danger/20 rounded-lg p-3 space-y-3">
                  <div className="flex gap-2">
                    <AlertCircle className="w-5 h-5 text-danger flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="text-sm text-text-primary font-medium">
                        Processing Failed
                      </p>
                      <p className="text-sm text-text-secondary mt-1">
                        {errorMessage}
                      </p>
                    </div>
                  </div>
                  <Button variant="secondary" onClick={processImage} className="w-full">
                    <RotateCcw className="w-4 h-4 mr-2" />
                    Retry Scan
                  </Button>
                </div>
              )}
            </div>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/bmp"
            onChange={handleFileSelect}
            className="hidden"
          />

          <div className="flex gap-2">
            {imagePreview ? (
              <>
                <Button
                  variant="secondary"
                  onClick={handleClear}
                  disabled={isProcessing}
                  className="flex-1"
                >
                  <RotateCcw className="w-4 h-4 mr-2" />
                  Clear
                </Button>
                <Button
                  onClick={processImage}
                  disabled={isProcessing}
                  className="flex-1"
                >
                  {isProcessing ? (
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  ) : (
                    <Scan className="w-4 h-4 mr-2" />
                  )}
                  {isProcessing ? 'Processing...' : 'Process Image'}
                </Button>
              </>
            ) : (
              <Button
                onClick={() => fileInputRef.current?.click()}
                className="w-full"
              >
                <ImageIcon className="w-4 h-4 mr-2" />
                Select Image
              </Button>
            )}
          </div>

          <div className="bg-bg-muted rounded-lg p-3">
            <p className="text-xs font-medium text-text-secondary mb-1">
              Tips for better results:
            </p>
            <ul className="text-xs text-text-muted space-y-1">
              <li>• Use a clear, well-lit photo of your timetable</li>
              <li>• Ensure text is readable and not blurry</li>
              <li>• Crop to show only the timetable area</li>
              <li>• You can edit detected subjects before saving</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};
