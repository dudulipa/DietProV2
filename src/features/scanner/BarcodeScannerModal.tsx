import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { cacheFood, findFoodByBarcode } from '@/db/repositories/foodRepo';
import { fetchProductByBarcode } from '@/services/openFoodFacts';
import type { FoodItem } from '@/types/domain';
import { createBarcodeDecoder } from './barcodeDecoder';
import { CameraView } from './CameraView';
import { captureFrame } from './cameraUtils';
import { isValidGtin } from './gtin';

const SCAN_INTERVAL_MS = 100;
const CAMERA_SIZE = { width: 1280, height: 720 };

interface BarcodeScannerModalProps {
  onFound: (food: FoodItem) => void;
  /** `offline`: não deu para consultar; o produto pode até existir. */
  onNotFound: (barcode: string, reason: 'missing' | 'offline') => void;
  onClose: () => void;
}

export function BarcodeScannerModal({ onFound, onNotFound, onClose }: BarcodeScannerModalProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const request = useRef<AbortController>(null);
  const [cameraReady, setCameraReady] = useState(false);
  const [lookingUp, setLookingUp] = useState<string>();
  const [typed, setTyped] = useState('');
  const [typedError, setTypedError] = useState<string | null>(null);

  useEffect(() => () => request.current?.abort(), []);

  const lookUp = async (barcode: string) => {
    setLookingUp(barcode);
    const controller = new AbortController();
    request.current = controller;
    const saved = await findFoodByBarcode(barcode);
    if (saved) return onFound(saved);
    if (!navigator.onLine) return onNotFound(barcode, 'offline');
    try {
      const product = await fetchProductByBarcode(barcode, controller.signal);
      if (!product) return onNotFound(barcode, 'missing');
      await cacheFood(product);
      onFound(product);
    } catch {
      if (!controller.signal.aborted) onNotFound(barcode, 'offline');
    }
  };
  const onDetect = useRef(lookUp);
  onDetect.current = lookUp;

  useEffect(() => {
    if (!cameraReady) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const scan = async () => {
      const decode = await createBarcodeDecoder();
      const tick = async () => {
        if (stopped || !videoRef.current || !frameRef.current) return;
        const code = await decode(captureFrame(videoRef.current, frameRef.current)).catch(() => null);
        if (stopped) return;
        if (!code) {
          timer = setTimeout(() => void tick(), SCAN_INTERVAL_MS);
          return;
        }
        navigator.vibrate?.(35);
        void onDetect.current(code);
      };
      await tick();
    };
    // Sem o leitor (falha ao baixar o módulo), a digitação abaixo continua funcionando.
    scan().catch(() => setTypedError('A leitura automática não carregou. Digite o código.'));
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [cameraReady]);

  return (
    <Modal title="Código de barras" onClose={onClose}>
      {lookingUp ? (
        <div role="status" className="flex flex-col items-center py-14 text-center">
          <span aria-hidden className="size-9 animate-spin rounded-full border-3 border-border-strong border-t-accent-primary" />
          <p className="mt-5 font-medium">Procurando o produto</p>
          <p className="mt-1 text-sm text-text-secondary">{lookingUp}</p>
        </div>
      ) : (
        <>
          <CameraView
            videoRef={videoRef}
            frameRef={frameRef}
            size={CAMERA_SIZE}
            className="aspect-4/3"
            frameClassName="inset-x-[9%] inset-y-[24%] [--scan-distance:100%]"
            scanning={cameraReady}
            onReadyChange={setCameraReady}
          >
            <p className="mt-3 text-center text-sm text-text-secondary">Centralize o código de barras na moldura.</p>
          </CameraView>
          <form
            noValidate
            className="mt-5 flex items-start gap-2 border-t border-border-subtle pt-5"
            onSubmit={(event) => {
              event.preventDefault();
              const code = typed.replace(/\D/g, '');
              if (isValidGtin(code)) void lookUp(code);
              else setTypedError('Confira os números: esse código não é válido.');
            }}
          >
            <Input
              className="flex-1"
              label="Ou digite o código"
              inputMode="numeric"
              maxLength={20}
              placeholder="7891000100103"
              value={typed}
              error={typedError}
              onChange={(value) => {
                setTyped(value);
                setTypedError(null);
              }}
            />
            <Button type="submit" variant="secondary" size="lg" className="mt-[26px]" disabled={!typed.trim()}>
              Buscar
            </Button>
          </form>
        </>
      )}
    </Modal>
  );
}
