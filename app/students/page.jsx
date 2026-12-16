import { redirect } from 'next/navigation';
import { getServerSession } from '@/lib/auth';
import StudentsClient from '@/components/StudentsClient';

export const dynamic = 'force-dynamic';

export default async function StudentsPage() {
  const session = await getServerSession();
  if (!session) redirect('/login');

  return <StudentsClient user={session} />;
}
