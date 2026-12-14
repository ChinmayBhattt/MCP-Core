import { NextResponse } from 'next/server';
import { z } from 'zod';
import { saveGeneratedPrompt } from '@/lib/db/store';
import { generateIntegrationPrompt } from '@/lib/prompts/generator';
import { getCurrentSession } from '@/lib/security/auth';

const PromptRequestSchema = z.object({
  integrationId: z.string().min(1),
  framework: z.enum(['Next.js', 'React', 'Node.js', 'FastAPI', 'Express.js']),
  language: z.enum(['TypeScript', 'JavaScript', 'Python']),
  databaseTech: z.enum(['PostgreSQL', 'Supabase', 'Prisma', 'Drizzle', 'None']),
  deploymentEnv: z.enum(['Vercel', 'Docker', 'Node Server', 'AWS / Cloud']),
  integrationMethod: z.enum(['SDK / API', 'MCP Server', 'Full-Stack (SDK + MCP)']),
  appContext: z.string().max(400).optional(),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = PromptRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid prompt parameters', details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const result = generateIntegrationPrompt(parsed.data);
    const session = await getCurrentSession();

    await saveGeneratedPrompt({
      userId: session?.userId ?? null,
      integrationId: parsed.data.integrationId,
      framework: parsed.data.framework,
      language: parsed.data.language,
      databaseTech: parsed.data.databaseTech,
      deploymentEnv: parsed.data.deploymentEnv,
      integrationMethod: parsed.data.integrationMethod,
      generatedPrompt: result.prompt,
      validationPassed: result.validation.valid,
    });

    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Prompt generation failed' },
      { status: 400 }
    );
  }
}
