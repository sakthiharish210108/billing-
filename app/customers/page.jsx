import { redirect } from 'next/navigation';
import { getServerSession } from '@/lib/auth';
import CustomersClient from '@/components/CustomersClient';

export const dynamic = 'force-dynamic';

export default async function CustomersPage({ searchParams }) {
  const session = await getServerSession();
  if (!session) redirect('/login');

  const params = await searchParams;
  const initialView = params?.view === 'birthdays' ? 'birthdays' : 'all';

  return <CustomersClient user={session} initialView={initialView} />;
}
