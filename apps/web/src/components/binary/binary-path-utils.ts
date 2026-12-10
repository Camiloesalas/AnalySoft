const BINARY_EXT_REGEX = /\.(?:exe|dll|asar)$/i;

export function isBinaryFilePath(input: string): boolean {
  return BINARY_EXT_REGEX.test(input.trim());
}

