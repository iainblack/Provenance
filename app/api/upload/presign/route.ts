import { auth, clerkClient } from '@clerk/nextjs/server';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createR2Client } from '@/lib/storage/r2';
import { randomUUID } from 'crypto';

const presignRequestSchema = z.object({
  filename: z.string().min(1).max(255),
  contentType: z.string().min(1),
});

export async function POST(request: NextRequest) {
  // Check authentication
  const { userId } = await auth();
  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  // Parse and validate request body
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parseResult = presignRequestSchema.safeParse(body);
  if (!parseResult.success) {
    return NextResponse.json(
      { error: `Invalid request: ${parseResult.error.errors.map(e => `${e.path.join('.')} - ${e.message}`).join(', ')}` },
      { status: 400 }
    );
  }

  const { filename, contentType } = parseResult.data;

  // Validate filename (no path separators)
  if (filename.includes('/') || filename.includes('\\')) {
    return NextResponse.json({ error: 'Filename cannot contain path separators' }, { status: 400 });
  }

  try {
    const r2Client = createR2Client();
    const assetId = randomUUID();
    const key = `uploads/${assetId}/${filename}`;

    const uploadUrl = await r2Client.getPresignedUploadUrl({
      key,
      contentType,
      expiresInSeconds: 900, // 15 minutes
    });

    return NextResponse.json({
      uploadUrl,
      assetId,
    });
  } catch (err) {
    console.error('Failed to generate presigned URL:', err);
    return NextResponse.json({ error: 'Failed to generate upload URL' }, { status: 500 });
  }
}