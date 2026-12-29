export function stripJsonc(text) {
  let uncommented = "";
  let inString = false;
  let escaped = false;
  let inLineComment = false;
  let inBlockComment = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];
    if (inLineComment) {
      if (ch === "\n") {
        inLineComment = false;
        uncommented += ch;
      }
      continue;
    }
    if (inBlockComment) {
      if (ch === "*" && next === "/") {
        inBlockComment = false;
        i++;
      }
      continue;
    }
    if (inString) {
      uncommented += ch;
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') {
      inString = true;
      uncommented += ch;
      continue;
    }
    if (ch === "/" && next === "/") {
      inLineComment = true;
      i++;
      continue;
    }
    if (ch === "/" && next === "*") {
      inBlockComment = true;
      i++;
      continue;
    }
    uncommented += ch;
  }

  let cleaned = "";
  inString = false;
  escaped = false;
  for (let i = 0; i < uncommented.length; i++) {
    const ch = uncommented[i];
    if (inString) {
      cleaned += ch;
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') {
      inString = true;
      cleaned += ch;
      continue;
    }
    if (ch === ",") {
      let lookahead = i + 1;
      while (
        lookahead < uncommented.length &&
        /\s/.test(uncommented[lookahead])
      ) {
        lookahead++;
      }
      if (uncommented[lookahead] === "}" || uncommented[lookahead] === "]") {
        continue;
      }
    }
    cleaned += ch;
  }
  return cleaned;
}

export function parseJsonc(text) {
  return JSON.parse(stripJsonc(text));
}
