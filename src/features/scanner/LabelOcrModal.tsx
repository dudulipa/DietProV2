import { Camera, Contrast, ImageUp, RotateCcw } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { saveCustomFood } from '@/db/repositories/foodRepo';
import { NutritionFields } from '@/features/diary/NutritionFields';
import { draftFromForm, emptyForm, NUTRIENT_FIELDS, type NutritionForm, validateForm } from '@/features/diary/nutritionForm';
import type { FoodItem } from '@/types/domain';
import { focusFirstError } from '@/utils/focusFirstError';
import { formFromLabel, parseAnvisaLabel } from './anvisaParser';
import { CameraView } from './CameraView';
import { captureFrame } from './cameraUtils';
import { preprocessImage } from './imagePreprocess';
import { createOcrReader, type OcrProgress, type OcrReader } from './OcrWorkerService';

const CAMERA_SIZE = { width: 1920, height: 1080 };

type Photo = HTMLCanvasElement | ImageBitmap;

interface LabelOcrModalProps {
  /** O que já se sabe do alimento: nome digitado, código de barras lido. */
  initial?: Partial<NutritionForm>;
  onSaved: (food: FoodItem) => void;
  onClose: () => void;
}

type Step =
  | { type: 'capture'; error?: string }
  | { type: 'reading'; preview: string }
  | { type: 'review'; photo?: Photo; preview?: string; highContrast: boolean; notes: string[] };

export function LabelOcrModal({ initial, onSaved, onClose }: LabelOcrModalProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const reader = useRef<OcrReader>(null);
  const [cameraReady, setCameraReady] = useState(false);
  const [step, setStep] = useState<Step>({ type: 'capture' });
  const [progress, setProgress] = useState<OcrProgress>({ label: '', percent: 0 });
  const [form, setForm] = useState(() => emptyForm(initial));
  const [submitted, setSubmitted] = useState(false);
  const errors = validateForm(form);

  useEffect(
    () => () => {
      reader.current?.dispose();
      reader.current = null;
    },
    [],
  );

  const read = async (photo: Photo, highContrast: boolean) => {
    reader.current ??= createOcrReader(setProgress);
    const active = reader.current;
    try {
      const image = preprocessImage(photo, highContrast);
      const preview = image.toDataURL('image/jpeg', 0.7);
      setStep({ type: 'reading', preview });
      const label = parseAnvisaLabel(await active.read(image));
      if (reader.current !== active) return; // fechado durante a leitura
      const doubtful = NUTRIENT_FIELDS.filter(({ key }) => label.confidenceByField[key] === 'low');
      const notes = [...label.warnings];
      if (doubtful.length > 0) notes.push(`Leitura incerta em: ${doubtful.map((field) => field.label.toLowerCase()).join(', ')}.`);
      setForm((current) => formFromLabel(label, { name: current.name, brand: current.brand, barcode: current.barcode }));
      setStep({ type: 'review', photo, preview, highContrast, notes });
    } catch {
      if (reader.current !== active) return;
      setStep({
        type: 'capture',
        error: navigator.onLine
          ? 'O leitor não carregou. Tente de novo ou preencha à mão.'
          : 'Na primeira vez, o leitor precisa de internet para ser baixado. Depois disso funciona offline.',
      });
    }
  };

  const readFile = async (file: File) => {
    try {
      await read(await createImageBitmap(file), false);
    } catch {
      setStep({ type: 'capture', error: 'Não consegui abrir essa imagem. Tente uma foto em JPG ou PNG.' });
    }
  };

  const save = async () => {
    setSubmitted(true);
    if (Object.keys(errors).length > 0) return focusFirstError();
    onSaved(await saveCustomFood(draftFromForm(form)));
  };

  if (step.type === 'reading') {
    return (
      <Modal title="Lendo o rótulo" onClose={onClose}>
        <img src={step.preview} alt="Foto do rótulo tratada para leitura" className="max-h-[50dvh] w-full rounded-2xl bg-bg-base object-contain" />
        <div role="status" className="mt-5 mb-2">
          <p className="mb-2 flex justify-between gap-3 text-sm">
            {progress.label}
            <span className="text-text-secondary">{Math.round(progress.percent)}%</span>
          </p>
          <ProgressBar label={progress.label} value={progress.percent} max={100} color="bg-accent-primary" />
        </div>
      </Modal>
    );
  }

  if (step.type === 'review') {
    const { photo, preview, highContrast, notes } = step;
    return (
      <Modal
        title={photo ? 'Confira a leitura' : 'Criar alimento'}
        onClose={onClose}
        tall
        footer={
          <Button size="lg" className="flex-1" onClick={() => void save()}>
            Salvar alimento
          </Button>
        }
      >
        {photo && preview && (
          <div className="mb-5">
            <img src={preview} alt="Rótulo fotografado, para comparar" className="max-h-56 w-full rounded-2xl bg-bg-base object-contain" />
            <div className="mt-2 flex gap-2">
              <Button variant="secondary" icon={RotateCcw} className="flex-1 px-2" onClick={() => setStep({ type: 'capture' })}>
                Outra foto
              </Button>
              <Button variant="secondary" icon={Contrast} className="flex-1 px-2" onClick={() => void read(photo, !highContrast)}>
                {highContrast ? 'Leitura normal' : 'Alto contraste'}
              </Button>
            </div>
          </div>
        )}
        {notes.length > 0 && (
          <ul className="mb-5 grid gap-1 rounded-xl border border-status-warning/40 bg-status-warning/8 px-3.5 py-3 text-sm">
            {notes.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        )}
        <NutritionFields form={form} errors={submitted ? errors : {}} onChange={setForm} />
      </Modal>
    );
  }

  return (
    <Modal title="Tabela nutricional" onClose={onClose}>
      {step.error && (
        <p role="alert" className="mb-4 rounded-xl border border-status-warning/40 bg-status-warning/8 px-3.5 py-3 text-sm">
          {step.error}
        </p>
      )}
      <CameraView
        videoRef={videoRef}
        frameRef={frameRef}
        size={CAMERA_SIZE}
        className="h-[min(26rem,52dvh)] w-full"
        frameClassName="inset-4"
        onReadyChange={setCameraReady}
        fallback={<PhotoButton label="Tirar foto" capture onPick={readFile} />}
      >
        <Button
          size="lg"
          icon={Camera}
          className="mt-4 w-full"
          disabled={!cameraReady}
          onClick={() => videoRef.current && frameRef.current && void read(captureFrame(videoRef.current, frameRef.current), false)}
        >
          Capturar tabela
        </Button>
      </CameraView>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <PhotoButton label="Escolher foto" onPick={readFile} />
        <Button variant="secondary" onClick={() => setStep({ type: 'review', highContrast: false, notes: [] })}>
          Preencher à mão
        </Button>
      </div>
      <p className="mt-4 text-center text-sm text-pretty text-text-secondary">
        Enquadre só a tabela, com boa luz e sem reflexo. A foto não sai deste aparelho.
      </p>
    </Modal>
  );
}

/** `capture` abre direto a câmera do celular; sem ele, o sistema oferece a galeria. */
function PhotoButton({ label, capture, onPick }: { label: string; capture?: boolean; onPick: (file: File) => Promise<void> }) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <Button variant="secondary" icon={capture ? Camera : ImageUp} onClick={() => input.current?.click()}>
        {label}
      </Button>
      <input
        ref={input}
        type="file"
        accept="image/*"
        capture={capture ? 'environment' : undefined}
        hidden
        aria-label={label}
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = ''; // permite escolher a mesma foto outra vez
          if (file) void onPick(file);
        }}
      />
    </>
  );
}
