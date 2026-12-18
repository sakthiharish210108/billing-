import { redirect } from 'next/navigation';
import { getServerSession } from '@/lib/auth';
import StockClient from '@/components/StockClient';

export const dynamic = 'force-dynamic';

export default async function StockPage({ searchParams }) {
  const session = await getServerSession();
  if (!session) redirect('/login');

  const params = await searchParams;
  const categoryId = params?.categoryId ? String(params.categoryId) : 'all';
  const initialFilter = params?.filter === 'low' ? 'low' : 'all';
  const initialSearch = params?.search ? String(params.search) : '';

  return (
    <StockClient
      user={session}
      initialCategoryId={categoryId}
      initialFilter={initialFilter}
      initialSearch={initialSearch}
    />
  );
}
