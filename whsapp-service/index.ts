import { createServer } from "./src/server.js";
import { client } from "./src/wa.js";

const port = Number(process.env.WHATSAPP_SERVICE_PORT || 3001);
const app = createServer();

app.listen(port, () => {
  console.log(`[whsapp-service] listening on http://127.0.0.1:${port}`);
  client.initialize();
});

