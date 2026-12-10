export function GET() {
  return Response.json({
    status: "ok",
    service: "nook-learning",
    timestamp: new Date().toISOString(),
  });
}
