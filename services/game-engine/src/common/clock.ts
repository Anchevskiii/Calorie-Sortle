import { Injectable } from '@nestjs/common';

/** Current time as a provider, so tests can move time forward (timed games, daily challenge). */
export abstract class Clock {
  abstract now(): Date;
}

@Injectable()
export class SystemClock extends Clock {
  now(): Date {
    return new Date();
  }
}
