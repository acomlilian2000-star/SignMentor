export function BrandMark({ compact = false }: { compact?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${compact ? "" : "text-slate-900"}`}>
      <span className="grid h-10 w-10 place-items-center rounded-[14px] bg-sky-500 shadow-md shadow-sky-200">
        <svg aria-hidden="true" viewBox="0 0 40 40" className="h-8 w-8" fill="none">
          <path d="M5.5 22.8c3.4-5.3 7.6-7.5 12.5-6.7l4.7 1c3.2.7 5.8 2.8 9.5 6.4l-3.9 3.8-6.2-3.2-5.9.8-5.4 4.7-5.3-6.8Z" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
          <path d="M8.2 19.8v-5.3m4.7 3.4v-6.2m4.8 5.2v-6m4.8 7.2v-4.9m6.8 10.1 3.5-3.3" stroke="white" strokeWidth="2.2" strokeLinecap="round"/>
        </svg>
      </span>
      {!compact && <span className="text-[17px] font-extrabold tracking-tight">SignMentor<span className="text-sky-600">.</span></span>}
    </span>
  );
}
