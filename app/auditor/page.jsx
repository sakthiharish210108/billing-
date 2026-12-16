import { redirect } from 'next/navigation';
import { getServerSession } from '@/lib/auth';
import AuditorClient from '@/components/AuditorClient';

export const dynamic = 'force-dynamic';

export default async function AuditorPage() {
  const session = await getServerSession();
  if (!session) redirect('/login');

  return <AuditorClient user={session} />;
}
