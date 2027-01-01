export const dynamic = 'force-dynamic';

export function GET(request: Request) {
  if (new URL(request.url).searchParams.has('e2e')) {
    const ready = process.env.USE_MOCK === 'true' && process.env.E2E_MOCK_DATA === 'true';
    return Response.json({ status: ready ? 'ok' : 'unavailable', e2eMock: ready }, {
      status: ready ? 200 : 503,
      headers: { 'Cache-Control': 'no-store' },
    });
  }
  return Response.json(
    { status: 'ok' },
    {
      headers: {
        'Cache-Control': 'no-store',
      },
    },
  );
}
