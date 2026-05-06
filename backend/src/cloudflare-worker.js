function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data, null, 2), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      ...headers,
    },
  });
}

function corsHeaders(origin) {
  return {
    "access-control-allow-origin": origin || "*",
    "access-control-allow-methods": "GET,POST,PUT,PATCH,DELETE,OPTIONS",
    "access-control-allow-headers": "content-type, authorization, x-api-key",
  };
}

async function handleRequest(request, env) {
  const url = new URL(request.url);
  const origin = env.CORS_ORIGIN || "*";
  const headers = corsHeaders(origin);

  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers });
  }

  if (url.pathname === "/health" || url.pathname === "/api/health") {
    return json(
      {
        status: "ok",
        service: "genidochayat-api",
        runtime: "cloudflare-workers",
        timestamp: new Date().toISOString(),
      },
      200,
      headers,
    );
  }

  if (url.pathname === "/api/db-check") {
    if (!env.DB) {
      return json({ error: "D1 binding DB is missing" }, 500, headers);
    }

    const result = await env.DB.prepare("SELECT 1 AS ok").first();
    return json(
      {
        status: "ok",
        database: "connected",
        result,
      },
      200,
      headers,
    );
  }

  return json(
    {
      error: "Not Found",
      availableRoutes: ["/health", "/api/health", "/api/db-check"],
    },
    404,
    headers,
  );
}

export default {
  fetch(request, env, ctx) {
    return handleRequest(request, env, ctx);
  },
};
