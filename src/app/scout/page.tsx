import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { canScout, isConfigured, isLocal } from '@/utils/scoutAccess';
import Login from './Login';
import Scout from './Scout';

export async function generateMetadata(): Promise<Metadata> {
  const robots = { index: false, follow: false };
  return (await canScout()) ? { title: 'مستشاري', robots } : { robots };
}

/** Private page: this computer, or a device that entered the password. */
export default async function ScoutPage() {
  if (await canScout()) return <Scout local={await isLocal()} />;
  if (!isConfigured()) notFound();
  return <Login />;
}
