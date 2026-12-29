export type OverrideSelector = string[];

export interface ReasonRecord {
  selector: string | OverrideSelector;
  reason: string;
  target?: string;
  workspaces?: string[];
  createdAt: string;
  updatedAt: string;
}

export interface ReasonDocument {
  version: number;
  reasons: ReasonRecord[];
}

export interface LoadedReasonStore {
  reasonText: string;
  reasonDocument: ReasonDocument;
  reasonStoreMissing: boolean;
  reasonStoreWritable: boolean;
}

export interface PackageManifest {
  overrides?: Record<string, unknown>;
  resolutions?: Record<string, unknown>;
  pnpm?: {
    overrides?: Record<string, unknown>;
  };
  config?: {
    "why-override"?: {
      timeout?: number | string;
    };
  };
  [key: string]: unknown;
}

export interface ValidateReasonsOptions {
  reasonDocument: ReasonDocument;
  selectors: OverrideSelector[];
  manifest: PackageManifest;
  minimumReviewAgeMs?: number;
  warn?: boolean;
}

export interface ValidatedReasons {
  reasonsBySelector: Map<string, string>;
  workspacesBySelector: Map<string, string>;
}

export interface InstalledInfo {
  name: string;
  version?: string;
  installedAt?: Date;
}

export interface CommandContext {
  workspaceRoot: string;
  manifest: PackageManifest;
  reasonStorePath: string;
  reasonStoreFilename: string;
  reasonText: string;
  reasonDocument: ReasonDocument;
  reasonStoreMissing: boolean;
  reasonStoreWritable: boolean;
  selectors: OverrideSelector[];
  reasonsBySelector: Map<string, string>;
  workspacesBySelector: Map<string, string>;
}

export interface OverrideTableEntry {
  selector: OverrideSelector;
  reason: string;
  workspacesText?: string;
}

export function runCheck(context: CommandContext): boolean;
export function runDoctor(context: CommandContext): void;
export function runPrune(context: CommandContext): void;

export function parseSelectorSegments(key: string): string[];
export function collectOverrideSelectors(
  overrides?: Record<string, unknown>,
  parentPath?: string[],
): OverrideSelector[];
export function selectorKey(selector: OverrideSelector): string;
export function collectAllManifestSelectors(
  manifest?: PackageManifest,
): OverrideSelector[];
export function formatSelector(selector: OverrideSelector): string;
export function packageNameFromSegment(segment: string): string;
export function getInstalledInfo(
  selector: OverrideSelector,
  workspaceRoot: string,
): InstalledInfo;
export function formatInstalledAt(date: Date): string;
export function getOverrideTarget(
  manifest: PackageManifest | undefined,
  selector: OverrideSelector,
): string | undefined;

export function getRecordSelector(
  record: unknown,
): OverrideSelector | undefined;
export function isUtcTimestamp(value: unknown): value is string;
export function isValidReasonRecord(record: unknown): record is ReasonRecord;
export function getPromptTimeoutSeconds(manifest: PackageManifest): number;
export function getExistingReasons(reasonDocument?: ReasonDocument): string[];
export function loadReasonStore(
  reasonStorePath: string,
  reasonStoreFilename: string,
): LoadedReasonStore;
export function validateReasons(
  options: ValidateReasonsOptions,
): ValidatedReasons;

export function wrapText(text: string, width: number): string[];
export function printOverrideTable(
  entries: OverrideTableEntry[],
  workspaceRoot: string,
  manifest: PackageManifest,
): void;

export function findWorkspaceRoot(): string;
export function findReasonStorePath(root: string): string;
