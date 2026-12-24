import type { WebGLRenderer } from "three";

const SLOW = 0.0215; // seconds a frame; 60 a second is 0.0167

/**
 * Watches how long frames really take. When a device cannot keep up, the 3D is
 * drawn with fewer pixels until it can. If that does not help, the sharpness comes back.
 */
export class Pace {
  private average = 1 / 60;
  private frames = 0;
  private before = 0;
  private done = false;
  /** True once this device has shown it is struggling. */
  slow = false;

  constructor(private renderer: WebGLRenderer) {}

  /** Call before drawing. Returns true when the drawing size changed. */
  tick(seconds: number) {
    if (this.done || seconds > 0.25) return false;
    this.average += (seconds - this.average) * 0.06;
    if (++this.frames < 60) return false;
    const ratio = this.renderer.getPixelRatio();
    if (this.before && this.average > this.before * 0.92) {
      this.done = true;
      this.renderer.setPixelRatio(ratio / 0.8);
      return true;
    }
    this.before = 0;
    if (this.average < SLOW) return false;
    this.slow = true;
    this.frames = 0;
    if (ratio * 0.8 < 0.8) {
      this.done = true;
      return false;
    }
    this.before = this.average;
    this.renderer.setPixelRatio(ratio * 0.8);
    return true;
  }
}
