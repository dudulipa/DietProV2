export const isCameraSupported = (): boolean => window.isSecureContext && Boolean(navigator.mediaDevices?.getUserMedia);

export async function openCamera(size: { width: number; height: number }): Promise<MediaStream> {
  if (!isCameraSupported()) throw new DOMException('Câmera indisponível', 'NotSupportedError');
  try {
    return await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: { ideal: 'environment' }, width: { ideal: size.width }, height: { ideal: size.height } },
    });
  } catch (cause) {
    // Androids antigos e algumas webcams recusam até as preferências "ideais".
    if (cause instanceof DOMException && cause.name === 'OverconstrainedError') {
      return navigator.mediaDevices.getUserMedia({ audio: false, video: true });
    }
    throw cause;
  }
}

export const stopCamera = (stream: MediaStream): void => {
  for (const track of stream.getTracks()) track.stop();
};

// `torch` ainda não está nos tipos do DOM.
type TorchCapabilities = MediaTrackCapabilities & { torch?: boolean };

export function torchTrack(stream: MediaStream): MediaStreamTrack | undefined {
  const track = stream.getVideoTracks()[0];
  const capabilities: TorchCapabilities | undefined = track?.getCapabilities?.();
  return capabilities?.torch ? track : undefined;
}

export const setTorch = (track: MediaStreamTrack, on: boolean): Promise<void> => {
  const constraints: MediaTrackConstraintSet & { torch: boolean } = { torch: on };
  return track.applyConstraints({ advanced: [constraints] });
};

export function describeCameraError(cause: unknown): { title: string; description: string } {
  switch (cause instanceof DOMException ? cause.name : '') {
    case 'NotAllowedError':
    case 'PermissionDeniedError':
      return {
        title: 'A câmera está bloqueada',
        description:
          'Para liberar no Chrome, toque no ícone ao lado do endereço e depois em Permissões. No iPhone, abra Ajustes › Safari › Câmera.',
      };
    case 'NotFoundError':
      return { title: 'Nenhuma câmera encontrada', description: 'Este aparelho não tem câmera disponível.' };
    case 'NotReadableError':
      return { title: 'A câmera está em uso', description: 'Outro aplicativo está usando a câmera. Feche-o e tente de novo.' };
    case 'NotSupportedError':
      return { title: 'Câmera indisponível', description: 'Este navegador só libera a câmera em páginas seguras (HTTPS).' };
    default:
      return { title: 'Não foi possível abrir a câmera', description: 'Tente de novo ou siga sem ela.' };
  }
}

/** Desenha no canvas só o que está dentro da moldura, considerando o corte do `object-fit: cover`. */
export function captureFrame(video: HTMLVideoElement, frame: HTMLElement): HTMLCanvasElement {
  const view = video.getBoundingClientRect();
  const area = frame.getBoundingClientRect();
  const scale = Math.max(view.width / video.videoWidth, view.height / video.videoHeight);
  const offsetX = (video.videoWidth * scale - view.width) / 2;
  const offsetY = (video.videoHeight * scale - view.height) / 2;

  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(area.width / scale));
  canvas.height = Math.max(1, Math.round(area.height / scale));
  canvas
    .getContext('2d', { willReadFrequently: true })
    ?.drawImage(
      video,
      (area.left - view.left + offsetX) / scale,
      (area.top - view.top + offsetY) / scale,
      canvas.width,
      canvas.height,
      0,
      0,
      canvas.width,
      canvas.height,
    );
  return canvas;
}
