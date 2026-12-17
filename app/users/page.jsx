import { redirect } from 'next/navigation';
import { getServerSession } from '@/lib/auth';
import UsersClient from '@/components/UsersClient';

export const dynamic = 'force-dynamic';

export default async function UsersPage() {
  const session = await getServerSession();
  if (!session) redirect('/login');

  return <UsersClient user={session} />;
}
