export default function Spinner({ fullScreen = false }) {
  const base = "animate-spin rounded-full h-8 w-8 border-b-2 border-primary"

  if (fullScreen) {
    return (
      <div className="fixed inset-0 flex items-center justify-center bg-white/80 z-50">
        <div className={base} />
      </div>
    )
  }

  return <div className={base} />
}
