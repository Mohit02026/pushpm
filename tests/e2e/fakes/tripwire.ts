import type { Socket } from "node:net";
import { listen, type Listening } from "./util";

// Set as the HTTP(S) proxy of the app under test (NODE_USE_ENV_PROXY). The fakes are exempt through
// NO_PROXY, so anything that lands here tried to leave the machine.
export class Tripwire {
  attempts: string[] = [];
  private listener!: Listening;

  get url() {
    return this.listener.url;
  }

  async start() {
    this.listener = await listen((req, res) => {
      this.attempts.push(`${req.method} ${req.url}`);
      res.writeHead(599);
      res.end("blocked by e2e tripwire");
    });
    this.listener.server.on("connect", (req, socket: Socket) => {
      this.attempts.push(`CONNECT ${req.url}`);
      socket.end("HTTP/1.1 599 Blocked\r\n\r\n");
    });
  }

  stop() {
    return this.listener.close();
  }
}
