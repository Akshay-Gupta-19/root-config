/**
 * The viewer's camera as a muted video element: asks the browser for it, lets it go, and notices when it
 * ends by itself (unplugged, or taken away in the browser's settings). Video only: no microphone.
 */
import { h } from '@akshayanimateddsa/visual-lab';

const WANTED: MediaStreamConstraints = { video: { width: { ideal: 1920 }, height: { ideal: 1080 } } };

/** Whether this browser can give a page the camera at all. */
export const hasCamera = (): boolean => typeof navigator !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia);

export class CameraStream {
  readonly video = h('video', { muted: true, playsinline: true, autoplay: true, 'aria-hidden': 'true' });
  private stream: MediaStream | null = null;

  constructor(private readonly onEnded: () => void) {
    this.video.muted = true; // the attribute alone doesn't mute a stream
  }

  /** Asks for the camera and shows it; rejects when the viewer or the browser refuses. */
  async start(): Promise<void> {
    this.stream = await navigator.mediaDevices.getUserMedia(WANTED);
    this.video.srcObject = this.stream;
    this.video.play().catch(() => undefined); // autoplay refused: the stream still shows on the next frame
    for (const track of this.stream.getVideoTracks()) track.addEventListener('ended', this.onEnded);
  }

  stop(): void {
    for (const track of this.stream?.getTracks() ?? []) track.stop();
    this.stream = null;
    this.video.srcObject = null;
  }
}
