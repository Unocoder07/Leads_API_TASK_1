import Link from "next/link";

export default function HomePage() {
  return (
    <main
      style={{
        fontFamily:
          "ui-sans-serif, system-ui, -apple-system, Segoe UI, sans-serif",
        maxWidth: 720,
        margin: "0 auto",
        padding: "3rem 1.5rem",
        lineHeight: 1.6,
      }}
    >
      <h1 style={{ marginBottom: "0.5rem" }}>Leads API</h1>
      <p style={{ color: "#444", marginTop: 0 }}>
        White &amp; Gold AI Solutions — backend-only REST API for GTA real-estate
        leads.
      </p>
      <ul>
        <li>
          <Link href="/api-docs">Swagger UI</Link>
        </li>
        <li>
          <code>POST /api/leads</code> — create a lead
        </li>
        <li>
          <code>GET /api/leads</code> — list / filter / paginate
        </li>
        <li>
          <code>GET /api/leads/:id</code> — lead detail + notes
        </li>
        <li>
          <code>PATCH /api/leads/:id</code> — status transition / append note
        </li>
      </ul>
      <p>
        All API routes require the <code>x-api-key</code> header. See the README
        for setup, policies, and examples.
      </p>
    </main>
  );
}
