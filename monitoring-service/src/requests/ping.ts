import * as net from "net";

export type PingResult = {
  success: boolean;
  responseTimeMs: number;
  error?: string;
};

export class PingExecutor {
  static async tcpPing(host: string, port: number): Promise<PingResult> {
    const start = performance.now();

    return new Promise<PingResult>((resolve) => {
      const TIMEOUT_MS = 5000;

      const socket = net.createConnection({ host, port, timeout: TIMEOUT_MS });

      socket.on("connect", () => {
        const elapsed = performance.now() - start;
        socket.end(); // Close gracefully
        resolve({
          success: true,
          responseTimeMs: elapsed,
        });
      });
      socket.on("error", (err: Error) => {
        const elapsed = performance.now() - start;
        resolve({
          success: false,
          responseTimeMs: elapsed,
          error: err.message,
        });
      });

      socket.on("timeout", () => {
        const elapsed = performance.now() - start;
        socket.destroy();
        resolve({
          success: false,
          responseTimeMs: elapsed,
          error: "Connection timed out",
        });
      });

      socket.on("close", () => {
        socket.end();
      });
    });
  }
}
