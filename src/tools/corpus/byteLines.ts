import { closeSync, openSync, readSync, statSync } from "node:fs";

const readChunkSize = 4 * 1024 * 1024;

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
