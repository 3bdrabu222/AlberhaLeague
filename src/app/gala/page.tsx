import { notFound } from 'next/navigation';
import Gala from '@/components/Gala';
import { seasonOver } from '@/utils/gala';

/** The ceremony does not exist until the last gameweek is saved. */
export default function GalaPage() {
  if (!seasonOver) notFound();
  return <Gala />;
}
