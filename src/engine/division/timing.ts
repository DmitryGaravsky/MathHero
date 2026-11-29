import type { Clock } from "../core/Exercise";
import { isDivisionActiveTime } from "./validation";

/** Inject performance.now in the controller. Only the accumulated elapsed time is portable. */
export class DivisionActiveTimer {
  private running = false;
  private lastSample: number | null = null;

  constructor(private readonly clock: Clock, private elapsed = 0) {
    if (!isDivisionActiveTime(elapsed)) throw new RangeError("Invalid division elapsed time");
  }

  private sample() {
    const now = this.clock.now();
    if (!isDivisionActiveTime(now)) throw new RangeError("Invalid division clock sample");
    return Math.max(this.lastSample ?? now, now);
  }

  resume() {
    if (this.running) return;
    this.lastSample = this.sample();
    this.running = true;
  }

  read(): number {
    if (this.running) {
      const sample = this.sample();
      const elapsed = this.elapsed + (sample - this.lastSample!);
      if (!isDivisionActiveTime(elapsed)) throw new RangeError("Invalid division elapsed time");
      this.lastSample = sample;
      this.elapsed = elapsed;
    }
    return this.elapsed;
  }

  pause(): number {
    const elapsed = this.read();
    this.running = false;
    return elapsed;
  }
}
