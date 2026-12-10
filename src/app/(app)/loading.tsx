export default function Loading() {
  return (
    <div className="container-page py-14">
      <div className="animate-pulse space-y-4">
        <div className="h-4 w-32 rounded-full bg-line" />
        <div className="h-12 w-2/3 max-w-xl rounded-2xl bg-line/70" />
        <div className="h-4 w-96 max-w-full rounded-full bg-line/60" />
        <div className="mt-10 grid gap-5 lg:grid-cols-2">
          <div className="h-72 rounded-[1.7rem] bg-line/45" />
          <div className="h-72 rounded-[1.7rem] bg-line/35" />
        </div>
      </div>
    </div>
  );
}
