const BYTES_IN_KILOBYTE = 1024;
const BYTES_IN_MEGABYTE = BYTES_IN_KILOBYTE * BYTES_IN_KILOBYTE;
const SMALLEST_SIZE = 0.1;

function toMegabytes(bytes: number | undefined): string {
  return ((bytes ?? 0) / BYTES_IN_MEGABYTE).toFixed(1);
}

// The size of a file, such as "2.1 MB". A small file shows 0.1 MB: 0.0 MB would look empty
function fileSize(bytes: number): string {
  return `${toMegabytes(Math.max(bytes, SMALLEST_SIZE * BYTES_IN_MEGABYTE))} MB`;
}

export { fileSize, toMegabytes };
