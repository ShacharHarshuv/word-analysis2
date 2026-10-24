import { closeSync, openSync, readSync, statSync } from "node:fs";

const readChunkSize = 4 * 1024 * 1024;

export type LineRecord = {
  line: string;
  start: bigint;
};

function decodeLine(lineBuf: Buffer) {
  if (lineBuf.length > 0 && lineBuf.at(-1) === 0x0d) {
    return lineBuf.subarray(0, -1).toString("utf8");
  }
  return lineBuf.toString("utf8");
}

export async function* byteLines(filePath: string): AsyncGenerator<LineRecord> {
  const fd = openSync(filePath, "r");
  const fileSize = statSync(filePath).size;
  let readPos = 0;
  let buffer = Buffer.alloc(0);
  let lineStartByte = 0;

  try {
    while (true) {
      const newlineIndex = buffer.indexOf(0x0a);
      if (newlineIndex === -1) {
        if (readPos >= fileSize) {
          if (buffer.length > 0) {
            yield { line: decodeLine(buffer), start: BigInt(lineStartByte) };
          }
          return;
        }

        const chunk = Buffer.alloc(
          Math.min(readChunkSize, fileSize - readPos),
        );
        const bytesRead = readSync(fd, chunk, 0, chunk.length, readPos);
        if (bytesRead === 0) {
          if (buffer.length > 0) {
            yield { line: decodeLine(buffer), start: BigInt(lineStartByte) };
          }
          return;
        }

        readPos += bytesRead;
        buffer = Buffer.concat([buffer, chunk.subarray(0, bytesRead)]);
        continue;
      }

      const lineBuf = buffer.subarray(0, newlineIndex);
      const consumed = newlineIndex + 1;
      yield { line: decodeLine(lineBuf), start: BigInt(lineStartByte) };
      lineStartByte += consumed;
      buffer = buffer.subarray(consumed);
    }
  } finally {
    closeSync(fd);
  }
}
