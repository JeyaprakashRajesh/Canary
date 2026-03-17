declare global {
  interface Window {
    axe: {
      run: (
        node?: Element | Document,
        options?: {
          runOnly?: unknown;
        }
      ) => Promise<{
        violations: Array<{
          id: string;
          description: string;
          impact?: "minor" | "moderate" | "serious" | "critical";
          helpUrl: string;
          nodes: Array<{
            target: Array<string | string[]>;
          }>;
        }>;
      }>;
    };
  }
}

export {};
