import { expandUpcE, isValidGtin } from './gtin';

export type BarcodeDecoder = (canvas: HTMLCanvasElement) => Promise<string | null>;

interface NativeDetector {
  detect(source: CanvasImageSource): Promise<{ rawValue: string; format: string }[]>;
}
interface NativeDetectorClass {
  new (options: { formats: string[] }): NativeDetector;
  getSupportedFormats(): Promise<string[]>;
}

const NATIVE_FORMATS = ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128'];

const toGtin = (text: string, isUpcE: boolean): string | null => {
  const code = isUpcE ? expandUpcE(text) : text;
  return isValidGtin(code) ? code : null;
};

/** Detector nativo onde existe (Chrome no Android, macOS); ZXing nos demais (iPhone, Firefox). */
export async function createBarcodeDecoder(): Promise<BarcodeDecoder> {
  if ('BarcodeDetector' in window) {
    const Detector = window.BarcodeDetector as NativeDetectorClass;
    const supported = await Detector.getSupportedFormats().catch((): string[] => []);
    if (supported.includes('ean_13')) {
      const detector = new Detector({ formats: NATIVE_FORMATS.filter((format) => supported.includes(format)) });
      return async (canvas) => {
        for (const { rawValue, format } of await detector.detect(canvas)) {
          const code = toGtin(rawValue, format === 'upc_e');
          if (code) return code;
        }
        return null;
      };
    }
  }

  const { BarcodeFormat, BrowserMultiFormatOneDReader } = await import('@zxing/browser');
  const { DecodeHintType } = await import('@zxing/library');
  const reader = new BrowserMultiFormatOneDReader(
    new Map<number, unknown>([
      [
        DecodeHintType.POSSIBLE_FORMATS,
        [BarcodeFormat.EAN_13, BarcodeFormat.EAN_8, BarcodeFormat.UPC_A, BarcodeFormat.UPC_E, BarcodeFormat.CODE_128],
      ],
      [DecodeHintType.TRY_HARDER, true],
    ]),
  );
  return async (canvas) => {
    try {
      const result = reader.decodeFromCanvas(canvas);
      return toGtin(result.getText(), result.getBarcodeFormat() === BarcodeFormat.UPC_E);
    } catch {
      // O ZXing lança exceção quando não há código no quadro.
      return null;
    }
  };
}
