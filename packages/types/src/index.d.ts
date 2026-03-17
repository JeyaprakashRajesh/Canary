export type ScanStatus = "queued" | "running" | "complete" | "failed";
export interface ScanJobPayload {
    scanId: string;
    url: string;
}
export interface ViolationResult {
    id: string;
    type: string;
    wcagLevel: "A" | "AA" | "AAA";
    selector: string;
    impact: "minor" | "moderate" | "serious" | "critical";
}
export interface ContrastComputation {
    foreground: string;
    background: string;
    ratio: number;
    required: number;
}
export interface WcagMapping {
    criterion: string;
    level: "A" | "AA" | "AAA";
}
export interface ScannerViolation {
    id: string;
    ruleId: string;
    description: string;
    impact: "minor" | "moderate" | "serious" | "critical";
    selector: string;
    htmlSnippet: string;
    wcag: WcagMapping;
    helpUrl: string;
    contrast?: ContrastComputation;
}
export interface ScannerReport {
    url: string;
    scannedAt: string;
    violations: ScannerViolation[];
}
