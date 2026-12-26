import { serveLocalBusinessImage } from '@/lib/local-business-images';

export const dynamic = 'force-dynamic';

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  return serveLocalBusinessImage((await params).id);
}
