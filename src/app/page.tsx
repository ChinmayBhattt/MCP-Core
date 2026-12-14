import { McpCoreClient } from '@/components/McpCoreClient';
import { getAllIntegrations, INTEGRATION_CATEGORIES } from '@/lib/integrations/registry';

export default function HomePage() {
  const integrations = getAllIntegrations();
  return <McpCoreClient initialIntegrations={integrations} categories={INTEGRATION_CATEGORIES} />;
}
