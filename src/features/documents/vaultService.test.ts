import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { VaultDocument } from './vaultModel';

const { getUserMock, fromMock, storageFromMock } = vi.hoisted(() => ({
  getUserMock: vi.fn(),
  fromMock: vi.fn(),
  storageFromMock: vi.fn(),
}));

vi.mock('../../lib/supabase', () => ({
  supabase: {
    auth: { getUser: getUserMock },
    from: fromMock,
    storage: { from: storageFromMock },
  },
}));

import {
  listDocuments,
  uploadDocument,
  recoverPendingDocument,
  removeDocument,
} from './vaultService';

const OWNER = '00000000-0000-4000-8000-000000000001';

function makeDoc(id: string, createdAt: string, status: 'pending' | 'ready' = 'ready'): VaultDocument {
  return {
    id,
    user_id: OWNER,
    label: 'Doc ' + id.slice(-2),
    category: 'other',
    expiry_date: null,
    mime_type: 'application/pdf',
    size_bytes: 128,
    status,
    created_at: createdAt,
  };
}

function makePdfFile(name = 'sample.pdf'): File {
  const bytes = new Uint8Array([37, 80, 68, 70, 45, 49, 46, 52]); // %PDF-1.4
  const f = new File([bytes], name, { type: 'application/pdf', lastModified: 1700000000000 });
  Object.defineProperty(f, 'slice', {
    value: () => ({ arrayBuffer: async () => bytes.buffer }),
  });
  return f;
}

describe('vaultService integrity', () => {
  beforeEach(() => {
    getUserMock.mockReset();
    fromMock.mockReset();
    storageFromMock.mockReset();
    getUserMock.mockResolvedValue({ data: { user: { id: OWNER } }, error: null });
  });

  it('uses stable keyset pagination until empty page even when server caps page size below 100', async () => {
    const pages = [
      [
        makeDoc('00000000-0000-4000-8000-000000000001', '2026-01-01T00:00:00Z'),
        makeDoc('00000000-0000-4000-8000-000000000002', '2026-01-03T00:00:00Z'),
      ],
      [makeDoc('00000000-0000-4000-8000-000000000003', '2026-01-02T00:00:00Z')],
      [],
    ];
    let pageIdx = 0;
    const cursors: string[] = [];

    fromMock.mockImplementation(() => {
      const builder: any = {
        select: () => builder,
        eq: () => builder,
        order: () => builder,
        limit: () => builder,
        gt: (_col: string, val: string) => {
          cursors.push(val);
          return builder;
        },
        then: (resolve: (v: unknown) => void) => resolve({ data: pages[pageIdx++], error: null }),
      };
      return builder;
    });

    const docs = await listDocuments(OWNER);
    expect(docs).toHaveLength(3);
    expect(cursors).toEqual([
      '00000000-0000-4000-8000-000000000002',
      '00000000-0000-4000-8000-000000000003',
    ]);
    // Sorted newest-first by created_at after full keyset load
    expect(docs.map((d) => d.id)).toEqual([
      '00000000-0000-4000-8000-000000000002',
      '00000000-0000-4000-8000-000000000003',
      '00000000-0000-4000-8000-000000000001',
    ]);
  });

  it('rejects duplicate or out-of-order rows during keyset pagination', async () => {
    const pages = [
      [makeDoc('00000000-0000-4000-8000-000000000005', '2026-01-01T00:00:00Z')],
      [makeDoc('00000000-0000-4000-8000-000000000005', '2026-01-01T00:00:00Z')],
    ];
    let pageIdx = 0;
    fromMock.mockImplementation(() => {
      const builder: any = {
        select: () => builder,
        eq: () => builder,
        order: () => builder,
        limit: () => builder,
        gt: () => builder,
        then: (resolve: (v: unknown) => void) => resolve({ data: pages[pageIdx++], error: null }),
      };
      return builder;
    });

    await expect(listDocuments(OWNER)).rejects.toThrow(/order could not be verified/i);
  });

  it('blocks duplicate concurrent submissions of the same file', async () => {
    let releaseUpload!: () => void;
    const uploadBlocked = new Promise<void>((resolve) => {
      releaseUpload = resolve;
    });

    const uploadMock = vi.fn().mockImplementation(async () => {
      await uploadBlocked;
      return { error: null };
    });
    storageFromMock.mockReturnValue({ upload: uploadMock, list: vi.fn() });

    fromMock.mockImplementation(() => ({
      insert: (payload: { id: string }) => ({
        select: () => ({
          single: async () => ({ data: { id: payload.id }, error: null }),
        }),
      }),
      update: () => ({
        eq: () => ({
          eq: (_c: string, idVal: string) => ({
            eq: () => ({
              select: () => ({
                single: async () => ({ data: { id: idVal }, error: null }),
              }),
            }),
          }),
        }),
      }),
    }));

    const file = makePdfFile();
    const first = uploadDocument(OWNER, file, 'Test Visa', 'visa', '');
    await expect(uploadDocument(OWNER, file, 'Test Visa', 'visa', '')).rejects.toThrow(/already being uploaded/i);
    releaseUpload();
    await first;
    expect(uploadMock).toHaveBeenCalledTimes(1);
  });

  it('rolls back pending metadata cleanly when storage upload fails and object is confirmed absent', async () => {
    const deleteSpy = vi.fn().mockReturnValue({
      eq: () => ({
        eq: () => ({
          eq: async () => ({ error: null }),
        }),
      }),
    });

    storageFromMock.mockReturnValue({
      upload: vi.fn().mockResolvedValue({ error: { message: 'network drop' } }),
      list: vi.fn().mockResolvedValue({ data: [], error: null }),
    });

    fromMock
      .mockReturnValueOnce({
        insert: (payload: { id: string }) => ({
          select: () => ({
            single: async () => ({ data: { id: payload.id }, error: null }),
          }),
        }),
      })
      .mockReturnValueOnce({ delete: deleteSpy });

    await expect(uploadDocument(OWNER, makePdfFile(), 'Rollback Doc', 'other', '')).rejects.toThrow(
      /no cloud file was stored/i
    );
    expect(deleteSpy).toHaveBeenCalledTimes(1);
  });

  it('recovers a pending upload to ready when the storage object already exists', async () => {
    const pendingDoc = makeDoc('00000000-0000-4000-8000-000000000099', new Date().toISOString(), 'pending');
    storageFromMock.mockReturnValue({
      list: vi.fn().mockResolvedValue({
        data: [{ name: `${pendingDoc.id}.pdf` }],
        error: null,
      }),
    });
    fromMock.mockReturnValue({
      update: () => ({
        eq: () => ({
          eq: () => ({
            eq: () => ({
              select: () => ({
                single: async () => ({ data: { id: pendingDoc.id }, error: null }),
              }),
            }),
          }),
        }),
      }),
    });

    const outcome = await recoverPendingDocument(OWNER, pendingDoc);
    expect(outcome).toBe('confirmed');
  });

  it('cleans up an orphaned pending record after the 15-minute grace period when storage object is absent', async () => {
    const oldTime = new Date(Date.now() - 20 * 60 * 1000).toISOString();
    const pendingDoc = makeDoc('00000000-0000-4000-8000-000000000088', oldTime, 'pending');
    storageFromMock.mockReturnValue({
      list: vi.fn().mockResolvedValue({ data: [], error: null }),
    });
    fromMock.mockReturnValue({
      delete: () => ({
        eq: () => ({
          eq: () => ({
            eq: () => ({
              select: () => ({
                maybeSingle: async () => ({ data: { id: pendingDoc.id }, error: null }),
              }),
            }),
          }),
        }),
      }),
    });

    const outcome = await recoverPendingDocument(OWNER, pendingDoc);
    expect(outcome).toBe('cleaned');
  });

  it('refuses immediate deletion of a fresh pending upload to protect in-flight transfers', async () => {
    const freshPending = makeDoc('00000000-0000-4000-8000-000000000077', new Date().toISOString(), 'pending');
    await expect(removeDocument(OWNER, freshPending)).rejects.toThrow(/15 minutes/i);
  });
});
