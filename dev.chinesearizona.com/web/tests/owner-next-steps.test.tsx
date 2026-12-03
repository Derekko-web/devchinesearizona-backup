import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';


vi.mock('next/link', () => ({
  default: ({ href, children, ...props }: { href: string; children: ReactNode; [key: string]: unknown }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

// Owner dashboard next steps (#451).

describe('OwnerNextSteps', () => {
  it('shows the payment note and claims under review, with the usual review time (#631)', async () => {
    const { OwnerNextSteps } = await import('@/components/directory/OwnerNextSteps');

    const en = renderToStaticMarkup(
      <OwnerNextSteps
        locale="en"
        pendingClaims={[{ id: 'c-1', businessName: 'Golden Dragon', createdAt: '2026-11-27T18:00:00.000Z' }]}
        returnNotice={{ tone: 'success', message: 'Payment received, thank you! Your plan is now on.' }}
      />
    );

    expect(en).toContain('Payment received, thank you! Your plan is now on.');
    expect(en).toContain('Your claim is under review');
    expect(en).toContain('Golden Dragon');
    expect(en).toContain('usually within one business day');
    expect(en).toContain('the listing appears on this page');

    const zh = renderToStaticMarkup(
      <OwnerNextSteps
        locale="zh"
        pendingClaims={[{ id: 'c-1', businessName: 'Golden Dragon', createdAt: '2026-11-27T18:00:00.000Z' }]}
      />
    );
    expect(zh).toContain('你的認領正在審核中');
    expect(zh).toContain('通常在一個工作天內完成');
    // The plan offer is shown once, inside the listing after its tools, not up here.
    expect(zh).not.toContain('查看方案');
    expect(zh).not.toContain('進階商家頁');
  });

  it('renders nothing when there is no next step', async () => {
    const { OwnerNextSteps } = await import('@/components/directory/OwnerNextSteps');

    expect(renderToStaticMarkup(<OwnerNextSteps locale="en" pendingClaims={[]} />)).toBe('');
  });
});

describe('getPendingBusinessClaimsForProfile', () => {
  afterEach(() => {
    vi.doUnmock('@/lib/supabase');
    vi.resetModules();
  });

  it("reads only this owner's pending claims", async () => {
    const ops: Array<[string, ...unknown[]]> = [];
    const builder: Record<string, unknown> = {};
    for (const op of ['select', 'eq', 'order', 'limit']) {
      builder[op] = (...args: unknown[]) => {
        ops.push([op, ...args]);
        return builder;
      };
    }
    builder.then = (resolve: (value: unknown) => unknown) =>
      Promise.resolve({
        data: [{ id: 'c-1', business_name: 'Golden Dragon', business_slug: null, created_at: '2026-11-27T18:00:00.000Z' }],
        error: null,
      }).then(resolve);

    vi.resetModules();
    vi.doMock('@/lib/supabase', () => ({
      getSupabaseClient: () => null,
      getSupabaseServiceClient: () => ({ from: () => builder }),
    }));
    const { getPendingBusinessClaimsForProfile } = await import('@/lib/directory-moderation');

    await expect(getPendingBusinessClaimsForProfile('profile-1')).resolves.toEqual([
      { id: 'c-1', businessName: 'Golden Dragon', businessSlug: undefined, createdAt: '2026-11-27T18:00:00.000Z' },
    ]);
    expect(ops).toContainEqual(['eq', 'profile_id', 'profile-1']);
    expect(ops).toContainEqual(['eq', 'status', 'pending']);
  });
});
