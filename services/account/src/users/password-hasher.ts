import { Injectable } from '@nestjs/common';
import { randomBytes, scrypt } from 'node:crypto';

const SALT_BYTES = 16;
const KEY_BYTES = 64;

@Injectable()
export class PasswordHasher {
  async hash(password: string): Promise<string> {
    const salt = randomBytes(SALT_BYTES);
    const key = await new Promise<Buffer>((resolve, reject) => {
      scrypt(password, salt, KEY_BYTES, (error, derivedKey) => {
        if (error) {
          reject(error);
          return;
        }
        resolve(derivedKey);
      });
    });

    return `scrypt$${salt.toString('base64url')}$${key.toString('base64url')}`;
  }
}
