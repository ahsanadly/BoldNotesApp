// meetTranscript.ts
// Use with an accessToken from react-native-app-auth (must belong to the organizer or have access).
type FetchTranscriptParams = {
  accessToken: string; // Google OAuth access token
  startUtc: string; // e.g., '2025-08-04T20:00:00Z'
  endUtc: string; // e.g., '2025-08-04T20:30:00Z'
  meetCode?: string; // e.g., 'ihq-fvpj-ido' (optional but helpful)
  pageSize?: number; // how many records to pull at once (default 100)
};

function overlaps(aStart: string, aEnd: string, bStart: Date, bEnd: Date) {
  return new Date(aStart) < bEnd && new Date(aEnd) > bStart;
}

async function jget<T>(url: string, token: string): Promise<T> {
  const res = await fetch(url, {headers: {Authorization: `Bearer ${token}`}});
  if (!res.ok)
    throw new Error(`${res.status} ${res.statusText}: ${await res.text()}`);
  return res.json();
}
async function tget(url: string, token: string): Promise<string> {
  const res = await fetch(url, {headers: {Authorization: `Bearer ${token}`}});
  if (!res.ok)
    throw new Error(`${res.status} ${res.statusText}: ${await res.text()}`);
  return res.text();
}

/**
 * Returns { hasTranscript, transcriptText, fileId, recordName, reason? }
 */
export async function fetchMeetTranscript(params: FetchTranscriptParams) {
  const {accessToken, startUtc, endUtc, meetCode, pageSize = 100} = params;
  const start = new Date(startUtc);
  const end = new Date(endUtc);

  // 1) List recent conference records (newest first). Paginate if needed.
  let nextPageToken: string | undefined;
  let matchedRecord: any | null = null;

  do {
    const url = new URL('https://meet.googleapis.com/v2/conferenceRecords');
    url.searchParams.set('pageSize', String(pageSize));
    if (nextPageToken) url.searchParams.set('pageToken', nextPageToken);

    const data: any = await jget(url.toString(), accessToken);
    const records = data.conferenceRecords ?? [];

    for (const r of records) {
      if (!overlaps(r.startTime, r.endTime, start, end)) continue;
      if (meetCode && r.space?.meetingCode && r.space.meetingCode !== meetCode)
        continue;
      matchedRecord = r;
      break;
    }
    if (matchedRecord) break;
    nextPageToken = data.nextPageToken;
  } while (nextPageToken);

  if (!matchedRecord) {
    return {
      hasTranscript: false,
      reason: 'No conference record in window' as const,
    };
  }

  const recordName: string = matchedRecord.name; // e.g., "conferenceRecords/abc123"

  // 2) List transcripts for this record
  const trn: any = await jget(
    `https://meet.googleapis.com/v2/${recordName}/transcripts`,
    accessToken,
  );
  const transcripts = trn.transcripts ?? [];
  if (!transcripts.length) {
    return {
      hasTranscript: false,
      recordName,
      reason: 'No transcript artifacts' as const,
    };
  }

  // 3) Try Drive export (Google Doc) first
  const first = transcripts[0];
  const fileId = first.driveDestination?.file?.id || first.file?.id || null;

  if (fileId) {
    try {
      const text = await tget(
        `https://www.googleapis.com/drive/v3/files/${fileId}/export?mimeType=text/plain`,
        accessToken,
      );
      return {hasTranscript: !!text, transcriptText: text, fileId, recordName};
    } catch (e: any) {
      // Likely a 403 if the signed-in user doesn't have access to organizer's Drive file
      // Fall through to entries
    }
  }

  // 4) Fallback: structured entries (speaker + timestamps)
  try {
    const entries: any = await jget(
      `https://meet.googleapis.com/v2/${first.name}/entries`,
      accessToken,
    );
    const text = (entries.entries ?? [])
      .map(
        (e: any) =>
          `${e.participant?.displayName || 'Speaker'}: ${
            e.text?.content || ''
          }`,
      )
      .join('\n');
    return {hasTranscript: !!text, transcriptText: text, fileId, recordName};
  } catch (e: any) {
    return {
      hasTranscript: false,
      recordName,
      reason: 'No access to Drive file and entries unavailable' as const,
    };
  }
}
