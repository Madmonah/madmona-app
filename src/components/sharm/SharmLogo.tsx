// شعار مؤقت لشرم الشيخ من تصميمنا (شمس وبحر) لحد ما اللوجو الرسمي يتبعت.
export default function SharmLogo({ name }: { name: string }) {
  return (
    <div className="flex items-center gap-2 rounded-2xl bg-white/95 px-3 py-2 shadow-[0_2px_10px_rgba(0,0,0,.18)]">
      <svg width="36" height="36" viewBox="0 0 48 48" role="img" aria-label="Sharm El Sheikh">
        <circle cx="24" cy="18" r="10" fill="#FA8125" />
        <path d="M4 30c5-4 9-4 14 0s9 4 14 0 9-4 12-2v6H4z" fill="#0077B6" />
        <path d="M4 37c5-4 9-4 14 0s9 4 14 0 9-4 12-2v9H4z" fill="#023E8A" />
      </svg>
      <div className="leading-tight">
        <div className="text-sm font-bold text-[#16201A]">{name}</div>
        <div className="text-[10px] font-semibold tracking-wide text-[#55605A]" dir="ltr">SHARM EL SHEIKH</div>
      </div>
    </div>
  )
}
