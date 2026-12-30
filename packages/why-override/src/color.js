export const useColor =
  process.stdout.isTTY && !process.env.NO_COLOR && process.env.TERM !== "dumb";

export const ansi = (code) => (text) =>
  useColor ? `\u001b[${code}m${text}\u001b[0m` : text;

export const color = {
  bold: ansi("1"),
  dim: ansi("2"),
  red: ansi("31"),
  cyan: ansi("36;1"),
  green: ansi("32"),
  yellow: ansi("33"),
  magenta: ansi("35;1"),
};

export function warnDiagnostic(message) {
  const text = `[why-override] Warning: ${message}`;
  const useWarnColor =
    Boolean(process.stderr.isTTY) &&
    !process.env.NO_COLOR &&
    process.env.TERM !== "dumb";
  console.warn(useWarnColor ? `\u001b[33;1m${text}\u001b[0m` : text);
}
