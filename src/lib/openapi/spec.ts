export const openApiSpec = {
  openapi: "3.0.3",
  info: {
    title: "White & Gold AI Solutions — Leads API",
    description:
      "Secure REST API for managing real-estate leads in the Greater Toronto Area. Every request requires the `x-api-key` header.\n\n**Auth in Swagger:** click **Authorize**, enter your API key value (no `Bearer` prefix), then **Authorize**. The key is sent as the `x-api-key` header on Try it out requests.",
    version: "1.0.0",
  },
  servers: [
    {
      url: "/",
      description: "Current host",
    },
  ],
  components: {
    securitySchemes: {
      ApiKeyAuth: {
        type: "apiKey",
        in: "header",
        name: "x-api-key",
      },
    },
    schemas: {
      Lead: {
        type: "object",
        properties: {
          id: { type: "string", format: "uuid" },
          name: { type: "string" },
          phone: {
            type: "string",
            description: "Normalized Canadian E.164 phone number",
            example: "+14162345678",
          },
          email: { type: "string", nullable: true, format: "email" },
          source: {
            type: "string",
            enum: ["website", "instagram", "facebook", "phone", "referral"],
          },
          budget: { type: "number", nullable: true, minimum: 0 },
          looking_for: { type: "string", nullable: true },
          status: {
            type: "string",
            enum: [
              "new",
              "contacted",
              "qualified",
              "closed_won",
              "closed_lost",
            ],
          },
          created_at: { type: "string", format: "date-time" },
          updated_at: { type: "string", format: "date-time" },
        },
      },
      LeadNote: {
        type: "object",
        properties: {
          id: { type: "string", format: "uuid" },
          note: { type: "string" },
          created_at: { type: "string", format: "date-time" },
        },
      },
      LeadDetail: {
        allOf: [
          { $ref: "#/components/schemas/Lead" },
          {
            type: "object",
            properties: {
              notes: {
                type: "array",
                items: { $ref: "#/components/schemas/LeadNote" },
              },
            },
          },
        ],
      },
      Pagination: {
        type: "object",
        properties: {
          page: { type: "integer" },
          limit: { type: "integer" },
          total: { type: "integer" },
          total_pages: { type: "integer" },
        },
      },
      ErrorResponse: {
        type: "object",
        properties: {
          success: { type: "boolean", example: false },
          error: {
            type: "object",
            properties: {
              code: { type: "string" },
              message: { type: "string" },
              details: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    field: { type: "string" },
                    message: { type: "string" },
                  },
                },
              },
            },
          },
        },
      },
    },
  },
  security: [{ ApiKeyAuth: [] }],
  paths: {
    "/api/leads": {
      post: {
        summary: "Create a lead",
        tags: ["Leads"],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["name", "phone", "source"],
                additionalProperties: false,
                properties: {
                  name: { type: "string", minLength: 1, maxLength: 200 },
                  phone: {
                    type: "string",
                    description: "Canadian phone number in any common format",
                    example: "+1 (416) 234-5678",
                  },
                  email: { type: "string", format: "email", nullable: true },
                  source: {
                    type: "string",
                    enum: [
                      "website",
                      "instagram",
                      "facebook",
                      "phone",
                      "referral",
                    ],
                  },
                  budget: { type: "number", minimum: 0, nullable: true },
                  looking_for: {
                    type: "string",
                    maxLength: 2000,
                    nullable: true,
                  },
                },
              },
            },
          },
        },
        responses: {
          "201": {
            description: "Lead created",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    success: { type: "boolean", example: true },
                    data: { $ref: "#/components/schemas/Lead" },
                  },
                },
              },
            },
          },
          "400": {
            description: "Validation error",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ErrorResponse" },
              },
            },
          },
          "401": {
            description: "Unauthorized",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ErrorResponse" },
              },
            },
          },
          "409": {
            description: "Duplicate phone number",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ErrorResponse" },
              },
            },
          },
        },
      },
      get: {
        summary: "List leads",
        tags: ["Leads"],
        parameters: [
          {
            name: "status",
            in: "query",
            schema: {
              type: "string",
              enum: [
                "new",
                "contacted",
                "qualified",
                "closed_won",
                "closed_lost",
              ],
            },
          },
          {
            name: "source",
            in: "query",
            schema: {
              type: "string",
              enum: [
                "website",
                "instagram",
                "facebook",
                "phone",
                "referral",
              ],
            },
          },
          {
            name: "page",
            in: "query",
            schema: { type: "integer", minimum: 1, default: 1 },
          },
          {
            name: "limit",
            in: "query",
            schema: {
              type: "integer",
              minimum: 1,
              maximum: 100,
              default: 20,
            },
          },
        ],
        responses: {
          "200": {
            description: "Paginated lead list",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    success: { type: "boolean", example: true },
                    data: {
                      type: "array",
                      items: { $ref: "#/components/schemas/Lead" },
                    },
                    pagination: { $ref: "#/components/schemas/Pagination" },
                  },
                },
              },
            },
          },
          "400": {
            description: "Validation error",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ErrorResponse" },
              },
            },
          },
          "401": {
            description: "Unauthorized",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ErrorResponse" },
              },
            },
          },
        },
      },
    },
    "/api/leads/{id}": {
      get: {
        summary: "Get a lead by id",
        tags: ["Leads"],
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string", format: "uuid" },
          },
        ],
        responses: {
          "200": {
            description: "Lead detail with notes",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    success: { type: "boolean", example: true },
                    data: { $ref: "#/components/schemas/LeadDetail" },
                  },
                },
              },
            },
          },
          "400": {
            description: "Invalid UUID",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ErrorResponse" },
              },
            },
          },
          "401": {
            description: "Unauthorized",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ErrorResponse" },
              },
            },
          },
          "404": {
            description: "Lead not found",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ErrorResponse" },
              },
            },
          },
        },
      },
      patch: {
        summary: "Update lead status and/or append a note",
        tags: ["Leads"],
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string", format: "uuid" },
          },
        ],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                additionalProperties: false,
                minProperties: 1,
                properties: {
                  status: {
                    type: "string",
                    enum: [
                      "new",
                      "contacted",
                      "qualified",
                      "closed_won",
                      "closed_lost",
                    ],
                  },
                  note: { type: "string", minLength: 1, maxLength: 5000 },
                },
              },
            },
          },
        },
        responses: {
          "200": {
            description: "Updated lead",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    success: { type: "boolean", example: true },
                    data: { $ref: "#/components/schemas/LeadDetail" },
                  },
                },
              },
            },
          },
          "400": {
            description: "Validation error",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ErrorResponse" },
              },
            },
          },
          "401": {
            description: "Unauthorized",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ErrorResponse" },
              },
            },
          },
          "404": {
            description: "Lead not found",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ErrorResponse" },
              },
            },
          },
          "409": {
            description: "Invalid status transition",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ErrorResponse" },
              },
            },
          },
        },
      },
    },
  },
} as const;
