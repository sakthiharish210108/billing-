import { redirect } from 'next/navigation';
import { getServerSession } from '@/lib/auth';
import CustomerDetailClient from '@/components/CustomerDetailClient';

export const dynamic = 'force-dynamic';

export default async function CustomerDetailPage({ params }) {
  const session = await getServerSession();
  if (!session) redirect('/login');

  const resolved = await params;
  return <CustomerDetailClient user={session} customerId={String(resolved.id)} />;
}
