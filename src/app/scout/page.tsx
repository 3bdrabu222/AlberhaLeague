import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { isLocal } from '@/utils/localOnly';
import Scout from './Scout';

export async function generateMetadata(): Promise<Metadata> {
  return (await isLocal()) ? { title: 'مستشاري' } : {};
}

/** Private page: friends get an ordinary 404. */
export default async function ScoutPage() {
  if (!(await isLocal())) notFound();
  return <Scout />;
}
