import { DashboardClient } from '@/components/DashboardClient';
import { getAllIntegrations } from '@/lib/integrations/registry';

export default function DashboardPage() {
  const integrations = getAllIntegrations();
  return <DashboardClient integrations={integrations} />;
}
