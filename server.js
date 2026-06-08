const http = require("http");
const fs = require("fs");
const path = require("path");

const PORT = process.env.PORT || 3000;
const PUBLIC_DIR = path.join(__dirname, "public");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
};

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(payload));
}

function readRequestBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";

    req.on("data", (chunk) => {
      body += chunk;
      if (body.length > 1_000_000) {
        reject(new Error("Request body too large"));
        req.destroy();
      }
    });

    req.on("end", () => resolve(body));
    req.on("error", reject);
  });
}

function sanitizeBaseUrl(input) {
  const value = String(input || "").trim();
  if (!value) {
    throw new Error("Base URL fehlt");
  }

  const url = new URL(value);
  return url.toString().replace(/\/$/, "");
}

function sanitizePath(input) {
  const value = String(input || "/chat/completions").trim();
  if (!value.startsWith("/")) {
    return `/${value}`;
  }
  return value;
}

async function handleModels(req, res) {
  try {
    const rawBody = await readRequestBody(req);
    const payload = JSON.parse(rawBody || "{}");

    const token = String(payload.token || "").trim();
    const baseUrl = sanitizeBaseUrl(payload.baseUrl);
    const modelsPath = sanitizePath(payload.modelsPath || "/models");

    if (!token) {
      return sendJson(res, 400, { success: false, error: "Token fehlt" });
    }

    const upstreamUrl = `${baseUrl}${modelsPath}`;
    const upstreamResponse = await fetch(upstreamUrl, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    const upstreamText = await upstreamResponse.text();
    let upstreamJson = null;

    try {
      upstreamJson = JSON.parse(upstreamText);
    } catch {
      upstreamJson = null;
    }

    if (!upstreamResponse.ok) {
      return sendJson(res, upstreamResponse.status, {
        success: false,
        error: "Upstream API Fehler",
        upstreamStatus: upstreamResponse.status,
        upstreamBody: upstreamJson || upstreamText,
      });
    }

    return sendJson(res, 200, {
      success: true,
      models: upstreamJson,
    });
  } catch (error) {
    return sendJson(res, 500, {
      success: false,
      error: error.message || "Unbekannter Fehler",
    });
  }
}

async function handleApiTest(req, res) {
  try {
    const rawBody = await readRequestBody(req);
    const payload = JSON.parse(rawBody || "{}");

    const token = String(payload.token || "").trim();
    const baseUrl = sanitizeBaseUrl(payload.baseUrl);
    const apiPath = sanitizePath(payload.apiPath);
    const model = String(payload.model || "").trim();
    const systemPrompt = String(payload.systemPrompt || "").trim();
    const userPrompt = String(payload.userPrompt || "").trim();
    const temperature = Number.isFinite(Number(payload.temperature)) ? Number(payload.temperature) : 0.2;
    const maxTokens = Number.isFinite(Number(payload.maxTokens)) ? Number(payload.maxTokens) : 512;

    if (!token) {
      return sendJson(res, 400, { success: false, error: "Token fehlt" });
    }
    if (!model) {
      return sendJson(res, 400, { success: false, error: "Model fehlt" });
    }
    if (!userPrompt) {
      return sendJson(res, 400, { success: false, error: "User Prompt fehlt" });
    }

    const messages = [];
    if (systemPrompt) {
      messages.push({ role: "system", content: systemPrompt });
    }
    messages.push({ role: "user", content: userPrompt });

    const upstreamUrl = `${baseUrl}${apiPath}`;
    const upstreamBody = {
      model,
      messages,
      temperature,
      max_tokens: maxTokens,
      stream: false,
    };

    const upstreamResponse = await fetch(upstreamUrl, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(upstreamBody),
    });

    const upstreamText = await upstreamResponse.text();
    let upstreamJson = null;

    try {
      upstreamJson = JSON.parse(upstreamText);
    } catch {
      upstreamJson = null;
    }

    if (!upstreamResponse.ok) {
      return sendJson(res, upstreamResponse.status, {
        success: false,
        error: "Upstream API Fehler",
        upstreamStatus: upstreamResponse.status,
        upstreamBody: upstreamJson || upstreamText,
      });
    }

    const content =
      upstreamJson &&
      upstreamJson.choices &&
      upstreamJson.choices[0] &&
      upstreamJson.choices[0].message &&
      typeof upstreamJson.choices[0].message.content === "string"
        ? upstreamJson.choices[0].message.content
        : null;

    return sendJson(res, 200, {
      success: true,
      content,
      rawResponse: upstreamJson || upstreamText,
    });
  } catch (error) {
    return sendJson(res, 500, {
      success: false,
      error: error.message || "Unbekannter Fehler",
    });
  }
}

function serveStatic(req, res) {
  let reqPath = req.url === "/" ? "/index.html" : req.url;
  reqPath = reqPath.split("?")[0];

  const safePath = path.normalize(reqPath).replace(/^([.][.][/\\])+/, "");
  const absolutePath = path.join(PUBLIC_DIR, safePath);

  if (!absolutePath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }

  fs.readFile(absolutePath, (err, data) => {
    if (err) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Not Found");
      return;
    }

    const ext = path.extname(absolutePath).toLowerCase();
    const type = MIME_TYPES[ext] || "application/octet-stream";

    res.writeHead(200, { "Content-Type": type });
    res.end(data);
  });
}

const server = http.createServer((req, res) => {
  if (req.method === "POST" && req.url === "/api/test") {
    handleApiTest(req, res);
    return;
  }

  if (req.method === "POST" && req.url === "/api/models") {
    handleModels(req, res);
    return;
  }

  if (req.method === "GET") {
    serveStatic(req, res);
    return;
  }

  sendJson(res, 405, { success: false, error: "Method Not Allowed" });
});

server.listen(PORT, () => {
  console.log(`Stackit API Test UI laeuft unter http://localhost:${PORT}`);
});
