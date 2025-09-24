export class WebsiteMonitor {
  static async executeWebMonitor(config: {
    url: string;
    checkStatus?: boolean;
    keywords?: string[];
  }): Promise<WebsiteMonitorResult> {
    const start = performance.now();
    try {
      const response = await fetch(config.url);
      const elapsed = performance.now() - start;

      if (
        (config.checkStatus && response.status < 200) ||
        response.status >= 300
      ) {
        return {
          success: false,
          responseTimeMs: elapsed,
          statusCode: response.status,
          error: `Unexpected status code: ${response.status}`,
        };
      }
      const keywords = config.keywords ?? [];
      if (keywords.length > 0) {
        const body = await response.text();
        const missing = keywords.filter((keyword) => !body.includes(keyword));
        if (missing.length > 0) {
          return {
            success: false,
            responseTimeMs: elapsed,
            statusCode: response.status,
            missingKeywords: missing,
            error: `Missing keywords: ${missing.join(", ")}`,
          };
        }
      }
      // Success
      return {
        success: true,
        responseTimeMs: elapsed,
        statusCode: response.status,
      };
    } catch (err) {
      const elapsed = performance.now() - start;
      if (err instanceof Error) {
        return {
          success: false,
          responseTimeMs: elapsed,
          error: err.message,
        };
      }
      return {
        success: false,
        responseTimeMs: elapsed,
        error: "Unknown error during web monitoring",
      };
    }
  }
}

export type WebsiteMonitorResult = {
  success: boolean;
  responseTimeMs: number;
  statusCode?: number;
  missingKeywords?: string[];
  error?: string;
};
