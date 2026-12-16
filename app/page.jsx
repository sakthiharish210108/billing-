import { redirect } from 'next/navigation';
import { getServerSession } from '@/lib/auth';
import DashboardClient from '@/components/DashboardClient';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const session = await getServerSession();
  if (!session) {
    redirect('/login');
  }

  return <DashboardClient user={session} />;
}
