import { NextResponse } from 'next/server';
import type { IntegrationCategoryId } from '@/lib/db/types';
import { filterIntegrations, INTEGRATION_CATEGORIES } from '@/lib/integrations/registry';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const category = (searchParams.get('category') || 'all') as IntegrationCategoryId | 'all';
  const query = searchParams.get('q') || '';

  const integrations = filterIntegrations({ category, query });
  return NextResponse.json({
    categories: INTEGRATION_CATEGORIES,
    integrations,
  });
}
