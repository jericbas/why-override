function parseSemver(v) {
  const match = String(v).match(/(\d+)\.(\d+)\.(\d+)/);
  if (!match) return null;
  return {
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3]),
  };
}

function compareVersions(a, b) {
  if (a.major !== b.major) return a.major - b.major;
  if (a.minor !== b.minor) return a.minor - b.minor;
  return a.patch - b.patch;
}

function satisfiesCaret(spec, target) {
  if (compareVersions(target, spec) < 0) return false;
  if (spec.major > 0) return target.major === spec.major;
  if (spec.minor > 0) {
    return target.major === 0 && target.minor === spec.minor;
  }
  return (
    target.major === 0 && target.minor === 0 && target.patch === spec.patch
  );
}

function satisfiesTilde(spec, target) {
  return (
    target.major === spec.major &&
    target.minor === spec.minor &&
    compareVersions(target, spec) >= 0
  );
}

function satisfiesComparator(comparator, target) {
  const token = comparator.trim();
  if (!token) return false;
  const lowered = token.toLowerCase();
  if (lowered === "*" || lowered === "x" || lowered === "latest") {
    return true;
  }
  if (token.startsWith("^")) {
    const spec = parseSemver(token.slice(1));
    return spec ? satisfiesCaret(spec, target) : false;
  }
  if (token.startsWith("~")) {
    const spec = parseSemver(token.slice(1));
    return spec ? satisfiesTilde(spec, target) : false;
  }

  const match = token.match(/^(>=|<=|>|<|=)?(.*)$/);
  const operator = match[1] ?? "=";
  const spec = parseSemver(match[2]);
  if (!spec) return false;
  const comparison = compareVersions(target, spec);
  if (operator === ">=") return comparison >= 0;
  if (operator === "<=") return comparison <= 0;
  if (operator === ">") return comparison > 0;
  if (operator === "<") return comparison < 0;
  return comparison === 0;
}

function satisfiesBranch(branch, target) {
  const trimmed = branch.trim();
  if (!trimmed) return false;
  const hyphen = trimmed.match(/^(\S+)\s+-\s+(\S+)$/);
  if (hyphen) {
    const min = parseSemver(hyphen[1]);
    const max = parseSemver(hyphen[2]);
    if (!min || !max) return false;
    return (
      compareVersions(target, min) >= 0 && compareVersions(target, max) <= 0
    );
  }
  const normalized = trimmed.replace(/(>=|<=|>|<|=|\^|~)\s+/g, "$1");
  return normalized
    .split(/\s+/)
    .filter(Boolean)
    .every((part) => satisfiesComparator(part, target));
}

export function isSatisfied(requestedSpec, targetVersion) {
  const target = parseSemver(targetVersion);
  if (!target) return false;
  const spec = String(requestedSpec).trim();
  if (!spec) return false;
  return spec.split("||").some((branch) => satisfiesBranch(branch, target));
}
