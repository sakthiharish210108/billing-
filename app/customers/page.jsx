import { redirect } from 'next/navigation';
import { getServerSession } from '@/lib/auth';
import CustomersClient from '@/components/CustomersClient';

export const dynamic = 'force-dynamic';

export default async function CustomersPage() {
  const session = await getServerSession();
  if (!session) redirect('/login');

  return <CustomersClient user={session} />;
}
