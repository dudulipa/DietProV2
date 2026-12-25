import dictionaryUrl from '@tesseract.js-data/por/4.0.0_best_int/por.traineddata.gz?url';
import { createWorker, OEM, PSM, type Worker } from 'tesseract.js';
import workerUrl from 'tesseract.js/dist/worker.min.js?url';
import coreUrl from 'tesseract.js-core/tesseract-core-simd-lstm.wasm.js?url';

export interface OcrProgress {
  label: string;
  /** 0 a 100. */
  percent: number;
}

/** Faixa que cada etapa do Tesseract ocupa na barra de progresso. */
const STAGES: Record<string, { start: number; end: number; label: string }> = {
  'loading tesseract core': { start: 20, end: 35, label: 'Preparando o leitor' },
  'initializing tesseract': { start: 35, end: 40, label: 'Preparando o leitor' },
  'loading language traineddata': { start: 40, end: 50, label: 'Preparando o leitor' },
  'initializing api': { start: 50, end: 55, label: 'Preparando o leitor' },
  'recognizing text': { start: 55, end: 100, label: 'Lendo a tabela nutricional' },
};

const absolute = (url: string) => new URL(url, document.baseURI).href;

async function download(url: string): Promise<void> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Falha ao baixar o leitor de rótulos (${response.status})`);
  await response.arrayBuffer();
}

/**
 * Leitor de texto em português num Web Worker. Tudo vem do próprio site: a foto não sai
 * do aparelho e o leitor funciona offline depois do primeiro uso.
 */
export function createOcrReader(onProgress: (progress: OcrProgress) => void) {
  let worker: Promise<Worker> | undefined;

  const start = async (): Promise<Worker> => {
    onProgress({ label: 'Baixando o leitor (só na primeira vez)', percent: 0 });
    // Baixar antes detecta a falta de rede: dentro do worker, o Tesseract ficaria esperando para sempre.
    const urls = [workerUrl, coreUrl, dictionaryUrl].map(absolute);
    await Promise.all(urls.map(download));
    const created = await createWorker('por', OEM.LSTM_ONLY, {
      workerPath: absolute(workerUrl),
      corePath: absolute(coreUrl),
      langPath: absolute(dictionaryUrl).replace(/\/[^/]*$/, ''),
      // Worker direto do site, e não de um blob: assim o service worker enxerga e guarda os arquivos.
      workerBlobURL: false,
      logger: ({ status, progress }) => {
        const stage = STAGES[status];
        if (stage) onProgress({ label: stage.label, percent: stage.start + (stage.end - stage.start) * progress });
      },
    });
    await created.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_BLOCK, preserve_interword_spaces: '1' });
    return created;
  };

  return {
    async read(image: HTMLCanvasElement): Promise<string> {
      worker ??= start();
      try {
        const { data } = await (await worker).recognize(image, {}, { text: true, blocks: false, hocr: false, tsv: false });
        return data.text;
      } catch (cause) {
        worker = undefined; // a próxima tentativa recomeça do zero
        throw cause;
      }
    },
    /** Libera ~100 MB de memória; importante no celular. */
    dispose(): void {
      void worker?.then((active) => active.terminate()).catch(() => undefined);
      worker = undefined;
    },
  };
}

export type OcrReader = ReturnType<typeof createOcrReader>;
