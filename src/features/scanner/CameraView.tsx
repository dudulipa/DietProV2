import { CameraOff, Flashlight, FlashlightOff } from 'lucide-react';
import { type ReactNode, type RefObject, useEffect, useRef, useState } from 'react';
import { Button, IconButton } from '@/components/ui/Button';
import { cx } from '@/utils/cx';
import { describeCameraError, openCamera, setTorch, stopCamera, torchTrack } from './cameraUtils';

interface CameraViewProps {
  videoRef: RefObject<HTMLVideoElement | null>;
  frameRef: RefObject<HTMLDivElement | null>;
  size: { width: number; height: number };
  /** Proporção da área da câmera. */
  className: string;
  /** Posição da moldura guia. */
  frameClassName: string;
  scanning?: boolean;
  /** Ações extras quando a câmera não abre. */
  fallback?: ReactNode;
  onReadyChange: (ready: boolean) => void;
  /** Instruções e botões que só fazem sentido com a câmera aberta. */
  children: ReactNode;
}

/** Câmera ao vivo com moldura. Desliga ao desmontar e sempre que o app sai de vista. */
export function CameraView({
  videoRef,
  frameRef,
  size,
  className,
  frameClassName,
  scanning,
  fallback,
  onReadyChange,
  children,
}: CameraViewProps) {
  const [visible, setVisible] = useState(!document.hidden);
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState<ReturnType<typeof describeCameraError>>();
  const [torch, setTorchState] = useState<{ track: MediaStreamTrack; on: boolean }>();
  const notifyReady = useRef(onReadyChange);
  notifyReady.current = onReadyChange;
  const { width, height } = size;

  useEffect(() => {
    const update = () => setVisible(!document.hidden);
    document.addEventListener('visibilitychange', update);
    return () => document.removeEventListener('visibilitychange', update);
  }, []);

  useEffect(() => {
    if (!visible) return;
    let stream: MediaStream | undefined;
    let cancelled = false;
    const start = async () => {
      const opened = await openCamera({ width, height });
      if (cancelled || !videoRef.current) return stopCamera(opened);
      stream = opened;
      videoRef.current.srcObject = opened;
      await videoRef.current.play();
      if (cancelled) return;
      const track = torchTrack(opened);
      setTorchState(track && { track, on: false });
      notifyReady.current(true);
    };
    start().catch((cause: unknown) => !cancelled && setError(describeCameraError(cause)));
    return () => {
      cancelled = true;
      if (stream) stopCamera(stream);
      setTorchState(undefined);
      notifyReady.current(false);
    };
  }, [visible, attempt, width, height, videoRef]);

  if (error) {
    return (
      <div className="flex flex-col items-center rounded-2xl border border-border-subtle bg-bg-base px-5 py-7 text-center">
        <CameraOff size={32} strokeWidth={1.25} aria-hidden className="text-text-muted" />
        <p role="alert" className="mt-3 font-medium">
          {error.title}
        </p>
        <p className="mt-1 max-w-sm text-sm text-pretty text-text-secondary">{error.description}</p>
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          <Button
            variant="secondary"
            onClick={() => {
              setError(undefined);
              setAttempt(attempt + 1);
            }}
          >
            Tentar de novo
          </Button>
          {fallback}
        </div>
      </div>
    );
  }

  return (
    <>
      <div className={cx('relative overflow-hidden rounded-2xl bg-bg-base', className)}>
        <video ref={videoRef} playsInline muted autoPlay className="size-full object-cover" />
        {/* A sombra enorme escurece tudo o que está fora da moldura. */}
        <div ref={frameRef} aria-hidden className={cx('absolute rounded-xl shadow-[0_0_0_100vmax_rgb(9_11_16/0.55)]', frameClassName)}>
          {['top-0 left-0 rounded-tl-xl border-t-3 border-l-3', 'top-0 right-0 rounded-tr-xl border-t-3 border-r-3', 'bottom-0 left-0 rounded-bl-xl border-b-3 border-l-3', 'right-0 bottom-0 rounded-br-xl border-r-3 border-b-3'].map((corner) => (
            <span key={corner} className={cx('absolute size-7 border-accent-primary', corner)} />
          ))}
          {scanning && <span className="absolute inset-x-3 top-2 bottom-2 animate-scan border-t-2 border-accent-primary" />}
        </div>
        {torch && (
          <IconButton
            icon={torch.on ? FlashlightOff : Flashlight}
            label={torch.on ? 'Desligar lanterna' : 'Ligar lanterna'}
            aria-pressed={torch.on}
            className="absolute right-2 bottom-2 bg-bg-base/80"
            onClick={() => {
              const on = !torch.on;
              setTorch(torch.track, on).then(
                () => setTorchState({ track: torch.track, on }),
                () => setTorchState(undefined),
              );
            }}
          />
        )}
      </div>
      {children}
    </>
  );
}
