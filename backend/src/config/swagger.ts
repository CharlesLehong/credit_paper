import swaggerJsdoc from 'swagger-jsdoc';

const options: swaggerJsdoc.Options = {
  definition: {
    openapi: '3.0.3',
    info: {
      title: 'Cyte Credit Paper Assessment API',
      version: '1.0.0',
      description: 'API for generating SARB Financial Condition Assessment Reports using Google Gemini LLMs.',
    },
    servers: [
      { url: '/api', description: 'API base path' },
    ],
    tags: [
      { name: 'Health', description: 'Server health check' },
      { name: 'Settings', description: 'Application configuration' },
      { name: 'Prompt Sets', description: 'Manage prompt set collections' },
      { name: 'Prompts', description: 'Manage individual prompts and versions' },
      { name: 'Examples', description: 'Manage few-shot example pairs' },
      { name: 'Assessment', description: 'Assessment lifecycle — create, review, approve, publish' },
      { name: 'Assessment Sections', description: 'Section editing, AI updates, and version management' },
      { name: 'Pipeline', description: 'Run multi-stage processing pipeline' },
    ],
    components: {
      schemas: {
        Error: {
          type: 'object',
          properties: {
            error: { type: 'string' },
          },
        },
        StatusResponse: {
          type: 'object',
          properties: {
            status: { type: 'string' },
          },
        },
        AssessmentStatus: {
          type: 'object',
          properties: {
            status_id: { type: 'integer', example: 2 },
            status_name: { type: 'string', example: 'In-progress' },
            section_count: { type: 'integer' },
            approved_count: { type: 'integer' },
          },
        },
        AssessmentSection: {
          type: 'object',
          properties: {
            id: { type: 'string', format: 'uuid' },
            sort_order: { type: 'integer' },
            title: { type: 'string' },
            content: { type: 'string', description: 'HTML content' },
            original_content: { type: 'string' },
            section_status_id: { type: 'integer', description: '1=Pending, 2=Approved, 3=Edited' },
            active_version_id: { type: 'string', format: 'uuid', nullable: true },
          },
        },
        AssessmentSectionVersion: {
          type: 'object',
          properties: {
            id: { type: 'string', format: 'uuid' },
            title: { type: 'string' },
            content: { type: 'string' },
            version_type_id: { type: 'integer', description: '1=Initial, 2=Edit, 3=AI Proposal' },
            created_at: { type: 'string', format: 'date-time' },
            is_active: { type: 'boolean' },
          },
        },
        SectionChatMessage: {
          type: 'object',
          properties: {
            id: { type: 'string', format: 'uuid' },
            chat_id: { type: 'string', format: 'uuid' },
            chat_role_id: { type: 'integer', description: '1=User, 2=Model' },
            content: { type: 'string' },
            version_id: { type: 'string', format: 'uuid', nullable: true },
            prompt_tokens: { type: 'integer', nullable: true },
            completion_tokens: { type: 'integer', nullable: true },
            total_tokens: { type: 'integer', nullable: true },
            created_at: { type: 'string', format: 'date-time' },
          },
        },
        Assessment: {
          type: 'object',
          properties: {
            id: { type: 'string', format: 'uuid' },
            status_id: { type: 'integer' },
            model_choice: { type: 'string', nullable: true },
            report_name: { type: 'string', nullable: true },
            prompt_set: { type: 'string', nullable: true },
            created_by: { type: 'string' },
            generation_time_ms: { type: 'integer', nullable: true },
            prompt_tokens: { type: 'integer', nullable: true },
            completion_tokens: { type: 'integer', nullable: true },
            total_tokens: { type: 'integer', nullable: true },
            created_at: { type: 'string', format: 'date-time' },
            generated_at: { type: 'string', format: 'date-time', nullable: true },
            finalized_at: { type: 'string', format: 'date-time', nullable: true },
            files: {
              type: 'array',
              items: { $ref: '#/components/schemas/AssessmentFile' },
            },
          },
        },
        AssessmentFile: {
          type: 'object',
          properties: {
            id: { type: 'string', format: 'uuid' },
            file_type_id: { type: 'integer', description: '1=Financial Ratio, 2=Audited Financial Statement' },
            filename: { type: 'string' },
            storage_path: { type: 'string' },
            size_bytes: { type: 'integer' },
            created_at: { type: 'string', format: 'date-time' },
          },
        },
        AssessmentLog: {
          type: 'object',
          properties: {
            id: { type: 'string', format: 'uuid' },
            assessment_id: { type: 'string', format: 'uuid' },
            event_type_id: { type: 'integer' },
            data: { type: 'string', nullable: true },
            sort_order: { type: 'integer' },
            created_at: { type: 'string', format: 'date-time' },
          },
        },
        PromptSet: {
          type: 'object',
          properties: {
            id: { type: 'string', format: 'uuid' },
            name: { type: 'string' },
            description: { type: 'string', nullable: true },
            is_default: { type: 'boolean' },
            cloned_from: { type: 'string', format: 'uuid', nullable: true },
            created_by: { type: 'string' },
            created_at: { type: 'string', format: 'date-time' },
          },
        },
        Prompt: {
          type: 'object',
          properties: {
            id: { type: 'string', format: 'uuid' },
            prompt_set_id: { type: 'string', format: 'uuid' },
            prompt_name: { type: 'string' },
            created_by: { type: 'string' },
            updated_at: { type: 'string', format: 'date-time', nullable: true },
            sections: {
              type: 'array',
              items: { $ref: '#/components/schemas/PromptSection' },
            },
          },
        },
        PromptSection: {
          type: 'object',
          properties: {
            id: { type: 'string', format: 'uuid' },
            prompt_id: { type: 'string', format: 'uuid' },
            title: { type: 'string' },
            description: { type: 'string', nullable: true },
            content: { type: 'string', nullable: true },
            sort_order: { type: 'integer' },
          },
        },
        PromptVersion: {
          type: 'object',
          properties: {
            id: { type: 'string', format: 'uuid' },
            prompt_id: { type: 'string', format: 'uuid' },
            timestamp: { type: 'string', format: 'date-time' },
            created_by: { type: 'string' },
            created_at: { type: 'string', format: 'date-time' },
            sections: {
              type: 'array',
              items: { $ref: '#/components/schemas/PromptVersionSection' },
            },
          },
        },
        PromptVersionSection: {
          type: 'object',
          properties: {
            id: { type: 'string', format: 'uuid' },
            title: { type: 'string' },
            content: { type: 'string', nullable: true },
            sort_order: { type: 'integer' },
          },
        },
        Example: {
          type: 'object',
          properties: {
            id: { type: 'string', format: 'uuid' },
            display_name: { type: 'string' },
            created_at: { type: 'string', format: 'date-time' },
            files: {
              type: 'array',
              items: { $ref: '#/components/schemas/ExampleFile' },
            },
          },
        },
        ExampleFile: {
          type: 'object',
          properties: {
            id: { type: 'string', format: 'uuid' },
            example_id: { type: 'string', format: 'uuid' },
            filename: { type: 'string' },
            file_type: { type: 'string' },
            size_bytes: { type: 'integer' },
            storage_path: { type: 'string' },
          },
        },
        KeysConfig: {
          type: 'object',
          properties: {
            google_api_key: { type: 'boolean' },
            llamaparse_api_key: { type: 'boolean' },
            firecrawl_api_key: { type: 'boolean' },
            azure_storage: { type: 'boolean' },
          },
        },
        ModelsConfig: {
          type: 'object',
          properties: {
            default_model: { type: 'string' },
            thinking_model: { type: 'string' },
            available: { type: 'array', items: { type: 'string' } },
          },
        },
      },
    },
  },
  apis: ['./src/routes/*.ts'],
};

export const swagger_spec = swaggerJsdoc(options);
