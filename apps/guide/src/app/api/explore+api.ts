// Reads the changed screens of an Expo Explore report. The report's JSON API
// does not allow browser requests from other origins (CORS), so the guide
// asks this route instead. Only Explore report URLs on expo.app are allowed.

type Screen = {
  id: string;
  route: string;
  colorScheme?: string;
  status: string;
  review?: { description?: string };
  visual?: { mismatchPercentage?: number };
  headImage?: string;
  baseImage?: string;
  viewerUrl?: string;
};

export async function GET(request: Request) {
  const report = new URL(request.url).searchParams.get('report') ?? '';
  let url: URL;
  try {
    url = new URL(report);
  } catch {
    return Response.json({ error: 'Pass ?report=<Explore report URL>' }, { status: 400 });
  }
  if (url.protocol !== 'https:' || !url.hostname.endsWith('.expo.app') || !/^\/p\/[A-Za-z0-9]+\/?$/.test(url.pathname)) {
    return Response.json({ error: 'Not an Expo Explore report URL' }, { status: 400 });
  }
  const base = `${url.origin}${url.pathname.replace(/\/$/, '')}`;
  const response = await fetch(`${base}/api/v1/screens?status=modified,added,removed&limit=20`);
  if (!response.ok) {
    return Response.json({ error: `The report returned ${response.status}` }, { status: 502 });
  }
  const data = (await response.json()) as { items?: Screen[] };
  const screens = (data.items ?? []).map((s) => ({
    id: s.id,
    route: s.route,
    colorScheme: s.colorScheme ?? 'light',
    status: s.status,
    description: s.review?.description ?? '',
    mismatch: s.visual?.mismatchPercentage,
    headImage: s.headImage,
    baseImage: s.baseImage,
    viewerUrl: s.viewerUrl,
  }));
  return Response.json(
    { report: base, screens },
    { headers: { 'cache-control': 'public, max-age=300' } },
  );
}
