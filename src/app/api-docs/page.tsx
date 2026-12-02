"use client";

import { useEffect } from "react";

declare global {
  interface Window {
    SwaggerUIBundle?: {
      (config: Record<string, unknown>): unknown;
      presets: { apis: unknown };
    };
    SwaggerUIStandalonePreset?: unknown;
  }
}

function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${src}"]`);
    if (existing) {
      resolve();
      return;
    }
    const script = document.createElement("script");
    script.src = src;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error(`Failed to load ${src}`));
    document.body.appendChild(script);
  });
}

function loadStylesheet(href: string) {
  if (document.querySelector(`link[href="${href}"]`)) return;
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = href;
  document.head.appendChild(link);
}

export default function ApiDocsPage() {
  useEffect(() => {
    let cancelled = false;

    async function init() {
      loadStylesheet(
        "https://unpkg.com/swagger-ui-dist@5.17.14/swagger-ui.css",
      );

      await loadScript(
        "https://unpkg.com/swagger-ui-dist@5.17.14/swagger-ui-bundle.js",
      );
      await loadScript(
        "https://unpkg.com/swagger-ui-dist@5.17.14/swagger-ui-standalone-preset.js",
      );

      if (cancelled || !window.SwaggerUIBundle) return;

      window.SwaggerUIBundle({
        url: "/api/openapi",
        dom_id: "#swagger-ui",
        presets: [
          window.SwaggerUIBundle.presets.apis,
          window.SwaggerUIStandalonePreset,
        ],
        layout: "StandaloneLayout",
        docExpansion: "list",
        defaultModelsExpandDepth: 1,
        persistAuthorization: true,
        tryItOutEnabled: true,
      });
    }

    void init();

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <main style={{ minHeight: "100vh", background: "#fafafa" }}>
      <div
        style={{
          padding: "1rem 1.5rem",
          borderBottom: "1px solid #e5e5e5",
          background: "#fff",
          fontFamily:
            "ui-sans-serif, system-ui, -apple-system, Segoe UI, sans-serif",
        }}
      >
        <strong>How to set the API key:</strong> click{" "}
        <em>Authorize</em> (top right / lock icon) → paste your{" "}
        <code>API_KEY</code> → Authorize → Close. Then use{" "}
        <em>Try it out</em> on any endpoint.
      </div>
      <div id="swagger-ui" />
    </main>
  );
}
