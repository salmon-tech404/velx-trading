/**
 * Global Feature Flags configuration.
 */

const metaEnv = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;

export const FEATURE_FLAGS = {
  /**
   * When true, keeps legacy LiveChart on /chart.
   * Default is false: /chart redirects to Macro Calendar (/).
   */
  LEGACY_CHART_ENABLED: metaEnv?.VITE_ENABLE_LEGACY_CHART === "true",
} as const;
