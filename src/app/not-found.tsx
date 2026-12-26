import Link from 'next/link'

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-[#2B4521] p-8 text-center text-white">
      <img src="/madmona-logo.png" alt="" width={64} height={64} className="rounded-2xl" />
      <h1 className="text-2xl font-bold">الصفحة دي مش موجودة</h1>
      <p className="text-[#DCE6D6]">This page does not exist.</p>
      <Link href="/" className="rounded-2xl bg-[#FA8125] px-6 py-3 font-bold text-[#16201A]">Madmona · شرم الشيخ</Link>
    </main>
  )
}
