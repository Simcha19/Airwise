// Optional: turns the chat into a real AI assistant. Keeps your API key on the server, never in the browser.
// Run:  (PowerShell)  $env:ANTHROPIC_API_KEY="sk-ant-..."; node chat-proxy.mjs
// Then add  VITE_CHAT_API=http://localhost:8787/chat  to a .env file in your project root and restart `npm run dev`.
import http from "node:http";

const KEY = process.env.ANTHROPIC_API_KEY;
const SYSTEM = `You are Airwise AI, a friendly assistant inside an air quality app used in places like Nigeria.
Use ONLY the readings in the context JSON for numbers; never invent AQI values, times or events.
Give practical, short answers (under 120 words). Use **bold** sparingly. AQI follows the US EPA scale.
For health questions give general guidance and say you are not a doctor; advise medical care for severe symptoms.
Never suggest running a generator indoors. If asked about unrelated topics, steer back to air quality politely.`;

http.createServer(async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") return res.writeHead(204).end();
  if (req.method !== "POST" || req.url !== "/chat") return res.writeHead(404).end();
  let body = "";
  for await (const c of req) body += c;
  try {
    const { messages, context } = JSON.parse(body);
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": KEY, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({
        model: "claude-sonnet-5-5",
        max_tokens: 500,
        system: `${SYSTEM}\n\nContext:\n${JSON.stringify(context)}`,
        messages: messages.slice(-12),
      }),
    });
    const data = await r.json();
    res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify({ reply: data.content?.[0]?.text || "" }));
  } catch {
    res.writeHead(500, { "content-type": "application/json" }).end(JSON.stringify({ reply: "" }));
  }
}).listen(8787, () => console.log("Airwise chat proxy on http://localhost:8787/chat"));