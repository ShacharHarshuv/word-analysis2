import { closeSync, openSync, readSync, statSync, writeSync } from "node:fs";

const readChunkSize = 4 * 1024 * 1024;
export const corpusIndexReadChunkSize = 16 * 1024 * 1024;
const offsetWriteBatchBytes = 8 * 16_384;

export type LineRecord = {
  line: string;
  start: bigint;
  /** Byte offset where the following line begins. */
  nextStart: bigint;
};

function decodeLine(lineBuf: Buffer) {
  if (lineBuf.length > 0 && lineBuf.at(-1) === 0x0d) {
    return lineBuf.subarray(0, -1).toString("utf8");
  }
  return lineBuf.toString("utf8");
}

/** Fast newline count (same line boundaries as `byteLines`). */
export function countLinesInFile(filePath: string, maxLines?: number) {
  const fd = openSync(filePath, "r");
  const fileSize = statSync(filePath).size;
  let readPos = 0;
  let lineCount = 0;
  let lastByte = 0;
  const chunk = Buffer.alloc(readChunkSize);

  try {
    while (readPos < fileSize) {
      const toRead = Math.min(chunk.length, fileSize - readPos);
      const bytesRead = readSync(fd, chunk, 0, toRead, readPos);
      if (bytesRead === 0) {
        break;
      }
      readPos += bytesRead;
      for (let i = 0; i < bytesRead; i += 1) {
        if (chunk[i] === 0x0a) {
          lineCount += 1;
          if (maxLines !== undefined && lineCount >= maxLines) {
            return lineCount;
          }
        }
      }
      lastByte = chunk[bytesRead - 1]!;
    }

    if (fileSize > 0 && lastByte !== 0x0a) {
      lineCount += 1;
      if (maxLines !== undefined && lineCount > maxLines) {
        return maxLines;
      }
    }
  } finally {
    closeSync(fd);
  }

  return lineCount;
}

export type ByteLinesOptions = {
  /** Byte offset of the next line to read (must be a line boundary). */
  startByte?: bigint;
};

export type LineStartRecord = {
  start: bigint;
  /** Byte offset where the following line begins. */
  nextStart: bigint;
  blank: boolean;
};

function isBlankLineBytes(lineBuf: Buffer): boolean {
  for (let i = 0; i < lineBuf.length; i += 1) {
    const byte = lineBuf[i]!;
    if (byte !== 0x09 && byte !== 0x0d && byte !== 0x20) {
      return false;
    }
  }
  return true;
}

/** Scan newline boundaries without UTF-8 decoding (for corpus offset indexing). */
export function* scanLineStarts(
  filePath: string,
  options?: { maxLines?: number; readChunkSize?: number },
): Generator<LineStartRecord> {
  const fd = openSync(filePath, "r");
  const fileSize = statSync(filePath).size;
  const chunkSize = options?.readChunkSize ?? corpusIndexReadChunkSize;
  const maxLines = options?.maxLines;

  let readPos = 0;
  let offsetInFile = 0;
  let pending = Buffer.alloc(0);
  let lineCount = 0;

  try {
    while (pending.length > 0 || readPos < fileSize) {
      if (pending.length === 0) {
        const toRead = Math.min(chunkSize, fileSize - readPos);
        if (toRead <= 0) {
          break;
        }
        const chunk = Buffer.allocUnsafe(toRead);
        const bytesRead = readSync(fd, chunk, 0, toRead, readPos);
        if (bytesRead === 0) {
          break;
        }
        offsetInFile = readPos;
        readPos += bytesRead;
        pending =
          bytesRead === toRead ? chunk : chunk.subarray(0, bytesRead);
      }

      const newlineIndex = pending.indexOf(0x0a);
      if (newlineIndex === -1) {
        if (readPos >= fileSize) {
          if (pending.length > 0) {
            yield {
              start: BigInt(offsetInFile),
              nextStart: BigInt(fileSize),
              blank: isBlankLineBytes(pending),
            };
          }
          return;
        }

        const toRead = Math.min(chunkSize, fileSize - readPos);
        const chunk = Buffer.allocUnsafe(toRead);
        const bytesRead = readSync(fd, chunk, 0, toRead, readPos);
        if (bytesRead === 0) {
          yield {
            start: BigInt(offsetInFile),
            nextStart: BigInt(fileSize),
            blank: isBlankLineBytes(pending),
          };
          return;
        }
        readPos += bytesRead;
        pending = Buffer.concat([
          pending,
          bytesRead === toRead ? chunk : chunk.subarray(0, bytesRead),
        ]);
        continue;
      }

      let contentEnd = newlineIndex;
      if (contentEnd > 0 && pending[contentEnd - 1] === 0x0d) {
        contentEnd -= 1;
      }
      const lineBuf = pending.subarray(0, contentEnd);
      const consumed = newlineIndex + 1;
      const nextStart = offsetInFile + consumed;
      yield {
        start: BigInt(offsetInFile),
        nextStart: BigInt(nextStart),
        blank: isBlankLineBytes(lineBuf),
      };
      lineCount += 1;
      if (maxLines !== undefined && lineCount >= maxLines) {
        return;
      }

      offsetInFile = nextStart;
      pending = pending.subarray(consumed);
    }
  } finally {
    closeSync(fd);
  }
}

export class BufferedOffsetWriter {
  private readonly fd: number;
  private readonly buf = Buffer.alloc(offsetWriteBatchBytes);
  private pos = 0;

  constructor(filePath: string) {
    this.fd = openSync(filePath, "w");
  }

  write(offset: bigint) {
    this.buf.writeBigUInt64LE(offset, this.pos);
    this.pos += 8;
    if (this.pos >= this.buf.length) {
      this.flush();
    }
  }

  flush() {
    if (this.pos === 0) {
      return;
    }
    writeSync(this.fd, this.buf, 0, this.pos);
    this.pos = 0;
  }

  close() {
    this.flush();
    closeSync(this.fd);
  }
}

export async function* byteLines(
  filePath: string,
  options: ByteLinesOptions = {},
): AsyncGenerator<LineRecord> {
  const fd = openSync(filePath, "r");
  const fileSize = statSync(filePath).size;
  const startByte = options.startByte ?? 0n;
  let readPos = Number(startByte);
  let buffer = Buffer.alloc(0);
  let lineStartByte = readPos;

  try {
    while (true) {
      const newlineIndex = buffer.indexOf(0x0a);
      if (newlineIndex === -1) {
        if (readPos >= fileSize) {
          if (buffer.length > 0) {
            const start = BigInt(lineStartByte);
            yield {
              line: decodeLine(buffer),
              start,
              nextStart: BigInt(fileSize),
            };
          }
          return;
        }

        const chunk = Buffer.alloc(
          Math.min(readChunkSize, fileSize - readPos),
        );
        const bytesRead = readSync(fd, chunk, 0, chunk.length, readPos);
        if (bytesRead === 0) {
          if (buffer.length > 0) {
            const start = BigInt(lineStartByte);
            yield {
              line: decodeLine(buffer),
              start,
              nextStart: BigInt(fileSize),
            };
          }
          return;
        }

        readPos += bytesRead;
        buffer = Buffer.concat([buffer, chunk.subarray(0, bytesRead)]);
        continue;
      }

      const lineBuf = buffer.subarray(0, newlineIndex);
      const consumed = newlineIndex + 1;
      const start = BigInt(lineStartByte);
      lineStartByte += consumed;
      yield {
        line: decodeLine(lineBuf),
        start,
        nextStart: BigInt(lineStartByte),
      };
      buffer = buffer.subarray(consumed);
    }
  } finally {
    closeSync(fd);
  }
}
