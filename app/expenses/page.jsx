import { redirect } from 'next/navigation';
import { getServerSession } from '@/lib/auth';
import ExpensesClient from '@/components/ExpensesClient';

export const dynamic = 'force-dynamic';

export default async function ExpensesPage({ searchParams }) {
  const session = await getServerSession();
  if (!session) redirect('/login');

  const params = await searchParams;
  const category = params?.category ? String(params.category) : 'all';

  return <ExpensesClient user={session} initialCategory={category} />;
}
