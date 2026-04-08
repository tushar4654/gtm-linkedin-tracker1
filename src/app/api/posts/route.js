import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

/**
 * GET /api/posts
 * Query params:
 *   ?profileId=xxx     - filter by one profile
 *   ?relevant=true     - only posts matching saved interests
 */
export async function GET(req) {
  const { searchParams } = new URL(req.url);
  const profileId   = searchParams.get('profileId');
  const relevantOnly = searchParams.get('relevant') === 'true';

  const where = {};
  if (profileId) where.authorId = profileId;

  const [posts, interests] = await Promise.all([
    prisma.post.findMany({
      where,
      include: {
        author: { select: { id: true, name: true, title: true, url: true, avatarUrl: true } },
        _count:  { select: { commenters: true } },
      },
      orderBy: { postedAt: 'desc' },
    }),
    relevantOnly ? prisma.interest.findMany() : Promise.resolve([]),
  ]);

  // Attach relevance data to every post regardless of filter
  const allInterests = relevantOnly ? interests : await prisma.interest.findMany();

  const enriched = posts.map(p => {
    const lower = (p.content || '').toLowerCase();
    const matches = allInterests
      .filter(i => lower.includes(i.keyword.toLowerCase()))
      .map(i => i.keyword);
    return { ...p, matchedKeywords: matches, relevant: matches.length > 0 };
  });

  const result = relevantOnly ? enriched.filter(p => p.relevant) : enriched;

  return NextResponse.json({ posts: result });
}

export const dynamic = 'force-dynamic';
