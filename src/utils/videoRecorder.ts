export interface RecorderSession {
  stop: () => void;
  mimeType: string;
}

export function getBestSupportedMimeType(): { mimeType: string; extension: 'webm' | 'mp4' } {
  const candidates: Array<{ mime: string; ext: 'webm' | 'mp4' }> = [
    { mime: 'video/webm;codecs=vp9,opus', ext: 'webm' },
    { mime: 'video/webm;codecs=vp8,opus', ext: 'webm' },
    { mime: 'video/webm', ext: 'webm' },
    { mime: 'video/mp4;codecs=avc1,mp4a.40.2', ext: 'mp4' },
    { mime: 'video/mp4', ext: 'mp4' },
  ];

  if (typeof MediaRecorder === 'undefined') {
    return { mimeType: 'video/webm', extension: 'webm' };
  }

  for (const item of candidates) {
    if (MediaRecorder.isTypeSupported(item.mime)) {
      return { mimeType: item.mime, extension: item.ext };
    }
  }

  return { mimeType: '', extension: 'webm' };
}

export function sanitizeFilename(name: string): string {
  const cleaned = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || 'track';
}

export function startCanvasVideoRecording(options: {
  canvas: HTMLCanvasElement;
  audioStream: MediaStream | null;
  trackTitle: string;
  fps?: number;
  onComplete: (blobUrl: string, filename: string) => void;
  onError: (err: Error) => void;
}): RecorderSession {
  const { canvas, audioStream, trackTitle, fps = 30, onComplete, onError } = options;

  const canvasStream = canvas.captureStream(fps);
  const combinedStream = new MediaStream();

  canvasStream.getVideoTracks().forEach((track) => {
    combinedStream.addTrack(track);
  });

  if (audioStream) {
    audioStream.getAudioTracks().forEach((track) => {
      combinedStream.addTrack(track);
    });
  }

  const { mimeType, extension } = getBestSupportedMimeType();
  const recorderOptions: MediaRecorderOptions = {
    videoBitsPerSecond: 8_000_000,
    audioBitsPerSecond: 192_000,
  };
  if (mimeType) {
    recorderOptions.mimeType = mimeType;
  }

  const recorder = new MediaRecorder(combinedStream, recorderOptions);
  const chunks: BlobPart[] = [];
  let finished = false;

  recorder.ondataavailable = (ev: BlobEvent) => {
    if (ev.data && ev.data.size > 0) {
      chunks.push(ev.data);
    }
  };

  recorder.onerror = () => {
    if (!finished) {
      finished = true;
      canvasStream.getTracks().forEach((t) => t.stop());
      onError(new Error('Video recording encountered an encoding error.'));
    }
  };

  recorder.onstop = () => {
    if (finished) return;
    finished = true;
    canvasStream.getTracks().forEach((t) => t.stop());

    const blob = new Blob(chunks, {
      type: mimeType || `video/${extension}`,
    });
    const url = URL.createObjectURL(blob);
    const filename = `shiva-frequency-${sanitizeFilename(trackTitle)}.${extension}`;
    onComplete(url, filename);
  };

  recorder.start(1000);

  return {
    mimeType: mimeType || `video/${extension}`,
    stop: () => {
      if (recorder.state !== 'inactive') {
        recorder.stop();
      }
    },
  };
}
