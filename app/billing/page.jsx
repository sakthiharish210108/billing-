import { redirect } from 'next/navigation';
import { getServerSession } from '@/lib/auth';
import BillingClient from '@/components/BillingClient';

export const dynamic = 'force-dynamic';

export default async function BillingPage({ searchParams }) {
  const session = await getServerSession();
  if (!session) redirect('/login');

  const params = await searchParams;
  const studentId = params?.studentId ? String(params.studentId) : '';

  return <BillingClient user={session} initialStudentId={studentId} />;
}
