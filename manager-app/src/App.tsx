import { useEffect, useRef, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'

const paths: Record<string, ReactNode> = {
  crown: <><path d="m2 7 5 5 5-8 5 8 5-5-3 11H5Z"/><path d="M5 21h14"/></>,
  grid: <><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></>,
  trend: <><path d="M3 3v18h18M6 15l5-5 4 3 6-7m-5 0h5v5"/></>,
  cart: <><path d="M2 3h3l3 12h11l3-9H6"/><circle cx="9" cy="20" r="1"/><circle cx="18" cy="20" r="1"/></>,
  coins: <><ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v5c0 4 16 4 16 0V5M4 10v5c0 4 16 4 16 0v-5M4 15v4c0 4 16 4 16 0v-4"/></>,
  bars: <><path d="M3 21h18"/><rect x="5" y="12" width="3" height="6" rx=".5"/><rect x="11" y="8" width="3" height="10" rx=".5"/><rect x="17" y="3" width="3" height="15" rx=".5"/></>,
  wallet: <><path d="M20 8V5H5a2 2 0 0 0 0 4h16v11H5a2 2 0 0 1-2-2V7m18 6h-6v3h6"/><path d="M16 14.5h.1"/></>,
  box: <><path d="m12 22-9-5V7l9-5 9 5v10Zm0 0V12L3 7m9 5 9-5M7.5 4.5l9 5v4"/></>,
  users: <><circle cx="9" cy="8" r="3"/><path d="M2 21v-3a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v3M17 5a3 3 0 0 1 0 6m5 10v-3a5 5 0 0 0-4-5"/></>,
  shield: <><path d="m12 22 5-3a7 7 0 0 0 4-6V5l-9-3-9 3v8a7 7 0 0 0 4 6Z"/><path d="m8 12 3 3 5-6"/></>,
  gear: <><path d="m10 2-.7 3-2 .9-2.8-1.4-2 3.4 2.2 2.1v2.4l-2.2 2.1 2 3.4 2.8-1.4 2 .9.7 3h4l.7-3 2-.9 2.8 1.4 2-3.4-2.2-2.1V10l2.2-2.1-2-3.4-2.8 1.4-2-.9-.7-3Z"/><circle cx="12" cy="11.2" r="3"/></>,
  calendar: <><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 2v6m10-6v6M3 10h18m-13 5h2m4 0h2"/></>,
  plus: <path d="M12 5v14M5 12h14"/>,
  down: <path d="m6 9 6 6 6-6"/>,
  up: <path d="M7 17 17 7M7 7h10v10"/>,
  arrow: <path d="M4 12h16m-6-6 6 6-6 6"/>,
  pause: <path d="M9 5v14m6-14v14"/>,
  play: <path d="m8 5 12 7-12 7Z"/>,
  flag: <path d="M4 22V3c5-4 11 4 16 0v11c-5 4-11-4-16 0m5-12v11m6-9v11M4 8c5-4 11 4 16 0"/>,
  receipt: <><path d="M5 3h14v18l-3-2-4 2-4-2-3 2Z"/><path d="M9 8h6m-6 4h6m-6 4h3"/></>,
  bolt: <path d="m13 2-9 12h7l-1 8 10-12h-7Z"/>,
  menu: <path d="M3 6h18M3 12h18M3 18h18"/>,
  close: <path d="m6 6 12 12M18 6 6 18"/>,
}

function Icon({ name, size = 20 }: { name: string; size?: number }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">{paths[name]}</svg>
}

const nav = [
  ['Overview', 'grid'], ['Sales', 'trend'], ['Purchases', 'cart'], ['Expenses', 'coins'], ['Financial Reports', 'bars'],
  ['Cash Management', 'wallet'], ['Inventory', 'box'], ['Staff & Roles', 'users'], ['Audit Trail', 'shield'], ['Settings', 'gear'],
]
type Kind = 'Sale' | 'Purchase' | 'Expense'
type Tx = { id: number; date: string; kind: Kind; description: string; amount: number }
const kinds: Kind[] = ['Sale', 'Purchase', 'Expense']
const colors = {
  Sale: { text: 'text-emerald-300', tile: 'bg-emerald-400/10 border-emerald-400/20', hex: '#34e3a2' },
  Purchase: { text: 'text-sky-300', tile: 'bg-sky-400/10 border-sky-400/20', hex: '#42baff' },
  Expense: { text: 'text-rose-300', tile: 'bg-rose-400/10 border-rose-400/20', hex: '#ff637f' },
  Balance: { text: 'text-amber-300', tile: 'bg-amber-400/10 border-amber-400/20', hex: '#f7c85e' },
}
const metrics = [
  { key: 'Sale', name: 'Total Sales', icon: 'trend' }, { key: 'Purchase', name: 'Purchases', icon: 'cart' },
  { key: 'Expense', name: 'Expenses', icon: 'coins' }, { key: 'Balance', name: 'Net Balance', icon: 'wallet' },
] as const
const day = (offset = 0) => { const d = new Date(); d.setDate(d.getDate() + offset); return d }
const dateKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const dateLabel = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
const number = (n: number) => new Intl.NumberFormat('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n)
const money = (n: number) => `N$ ${number(n)}`
const compact = (n: number) => `N$ ${new Intl.NumberFormat('en-GB', { notation: 'compact', maximumFractionDigits: 1 }).format(n)}`
const pct = (n: number) => `${n > 0 ? '+' : ''}${n.toFixed(1)}%`
const seed = (): Tx[] => {
  const rows: [number, Kind, string, number][] = [
    ...[8500, 12800, 10200, 14400, 10000, 14600, 14000].map((amount, i): [number, Kind, string, number] => [i - 6, 'Sale', i === 6 ? 'Bar sales' : 'Food & beverage sales', amount]),
    [-1, 'Expense', 'Rent', 10000], [-1, 'Purchase', 'Food supplies', 10000], [-2, 'Expense', 'Electricity', 4200], [-3, 'Purchase', 'Beverage stock', 22400],
    ...[-1, -2, -3, -4].map((i): [number, Kind, string, number] => [i - 6, 'Sale', 'Food & beverage sales', 17842.9]),
    [-8, 'Purchase', 'Previous week stock', 30652.79], [-9, 'Expense', 'Previous week operating costs', 13759.69],
  ]
  return rows.map(([offset, kind, description, amount], i) => ({ id: i, date: dateKey(day(offset)), kind, description, amount }))
}
const totals = (rows: Tx[]) => {
  const t = { Sale: 0, Purchase: 0, Expense: 0, Balance: 0 }
  rows.forEach(({ kind, amount }) => { t[kind] += amount })
  t.Balance = t.Sale - t.Purchase - t.Expense
  return t
}
const panel = 'min-w-0 rounded-2xl border border-[#233044] bg-[#0c1421]'
const control = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-[#2b394d] bg-[#121c2b] px-3 text-sm font-semibold text-slate-200 hover:border-amber-300/65'

function Hero({ motion, toggle }: { motion: boolean; toggle: () => void }) {
  const [failed, setFailed] = useState(false)
  return <section aria-label="Topcuz Pub racing banner" className="relative isolate flex min-h-[236px] items-center justify-center overflow-hidden rounded-2xl border border-[#394153] bg-[radial-gradient(ellipse_at_85%_60%,#17367a,transparent_55%),radial-gradient(ellipse_at_15%_60%,#553414,transparent_50%),linear-gradient(#0d1524,#080b14)] px-5 py-12 text-center sm:min-h-[246px]">
    {!failed && <>
      <img src="/topcuz-chase.webp" alt="" onError={() => setFailed(true)} className="absolute inset-0 -z-30 h-full w-full object-cover opacity-70" />
      {['left', 'right'].map(side => <div key={side} className={`pointer-events-none absolute inset-0 -z-20 ${side === 'left' ? '[mask-image:linear-gradient(to_right,black_38%,transparent_58%)]' : '[mask-image:linear-gradient(to_left,black_38%,transparent_58%)]'}`}>
        <img src="/topcuz-chase.webp" alt="" className={`h-full w-full scale-105 object-cover ${side === 'left' ? 'animate-pursuit-left origin-left' : 'animate-pursuit-right origin-right'} ${motion ? '' : '[animation-play-state:paused]'}`} />
      </div>)}
    </>}
    <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_center,#040713d6,transparent_68%),linear-gradient(0deg,#070b15cc,transparent_48%)]"/>
    <div className={`pointer-events-none absolute -inset-x-1/2 inset-y-0 -z-10 animate-speed-lines bg-[linear-gradient(105deg,transparent_28%,#fbbf2433_40%,transparent_49%,transparent_62%,#38bdf844_70%,transparent_75%)] mix-blend-screen ${motion ? '' : '[animation-play-state:paused]'}`}/>
    <div className="relative select-none">
      <div className="mb-2 flex items-center justify-center gap-3 font-mono text-xs font-bold tracking-[.24em] text-amber-200 uppercase"><span className="h-px w-8 bg-amber-300/60"/><Icon name="crown" size={17}/> Restaurant &amp; Bar <span className="h-px w-8 bg-amber-300/60"/></div>
      <h1 className="font-display text-[clamp(2.5rem,6.8vw,6.7rem)] leading-[.88] font-extrabold tracking-[-.015em] uppercase drop-shadow-[0_4px_16px_#000]"><span className="bg-gradient-to-b from-[#fff4ce] via-[#ffda79] to-[#c2852e] bg-clip-text text-transparent">Topcuz</span> <span className="bg-gradient-to-b from-white via-[#e3eaf9] to-[#909db9] bg-clip-text text-transparent">Pub</span></h1>
      <p className="mt-4 font-mono text-xs font-semibold tracking-[.19em] text-slate-100 uppercase sm:text-sm sm:tracking-[.28em]">Management Control Centre</p>
    </div>
    <span className="absolute bottom-4 left-4 hidden items-center gap-2 rounded-md border border-white/20 bg-[#080c16de] px-2.5 py-2 font-mono text-xs font-semibold tracking-widest text-slate-200 sm:flex"><Icon name="flag" size={14}/> NIGHT RUN / 01</span>
    <button onClick={toggle} aria-pressed={!motion} className="absolute right-3 bottom-2 flex min-h-11 items-center gap-2 rounded-lg border border-white/25 bg-[#080c16e8] px-3 text-sm font-semibold text-slate-100 hover:border-amber-300"><Icon name={motion ? 'pause' : 'play'} size={15}/>{motion ? 'Pause motion' : 'Play motion'}</button>
  </section>
}

function SalesChart({ values }: { values: { label: string; amount: number }[] }) {
  const [style, setStyle] = useState('bar')
  const max = Math.max(4, Math.ceil(Math.max(...values.map(v => v.amount)) / 4000)) * 4000
  const points = values.map((v, i) => `${(i + .5) / values.length * 700},${180 - v.amount / max * 180}`).join(' ')
  return <section className={`${panel} p-4 sm:p-5`}>
    <header className="mb-4 flex flex-wrap items-center justify-between gap-2"><div><h3 className="flex items-center gap-2 text-lg font-bold"><span className="text-amber-300"><Icon name="trend"/></span> Sales Trend</h3><p className="mt-0.5 text-sm text-slate-400">Revenue across the selected period</p></div><label className={`${control} relative`}><select aria-label="Sales chart style" value={style} onChange={e => setStyle(e.target.value)} className="absolute inset-0 w-full cursor-pointer appearance-none rounded-lg bg-transparent pl-3 text-transparent [&>option]:bg-[#121c2b] [&>option]:text-white"><option value="bar">Bar chart</option><option value="line">Line chart</option></select>{style === 'bar' ? 'Bar chart' : 'Line chart'} <Icon name="down" size={14}/></label></header>
    <div className="grid grid-cols-[46px_minmax(0,1fr)] gap-x-2 sm:grid-cols-[58px_minmax(0,1fr)]">
      <div className="relative h-[165px] text-right font-mono text-xs text-slate-400 sm:h-[180px]">{[1, .75, .5, .25, 0].map(f => <span key={f} className="absolute right-0 translate-y-1/2 whitespace-nowrap" style={{ bottom: `${f * 100}%` }}>{f ? compact(f * max) : 'N$ 0'}</span>)}</div>
      <div className="relative h-[165px] sm:h-[180px]" role="img" aria-label={values.map(v => `${v.label}: ${money(v.amount)}`).join('; ')}>
        {[0, 25, 50, 75, 100].map(f => <div key={f} className="pointer-events-none absolute inset-x-0 border-t border-dashed border-[#2b3a50]" style={{ bottom: `${f}%` }}/>)}
        {style === 'line' ? <svg viewBox="0 0 700 180" preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible"><polyline points={points} fill="none" stroke="#40dafa" strokeWidth="3" vectorEffect="non-scaling-stroke"/>{points.split(' ').map((p, i) => { const [x, y] = p.split(','); return <circle key={i} cx={x} cy={y} r="4" fill="#83ecff"/> })}</svg> :
          <div className="absolute inset-0 grid items-end" style={{ gridTemplateColumns: `repeat(${values.length}, minmax(0, 1fr))` }}>{values.map((v, i) => <div key={i} title={`${v.label}: ${money(v.amount)}`} className="relative mx-auto w-[61%] max-w-[74px] rounded-t-md border-t border-[#74e7ff] bg-gradient-to-b from-[#27d2ee] via-[#3688fb] to-[#8539f9] shadow-[0_0_19px_-6px_#5579ff]" style={{ height: `${v.amount / max * 100}%`, opacity: v.amount ? 1 : 0 }}><span className="absolute -top-5 left-1/2 hidden -translate-x-1/2 whitespace-nowrap font-mono text-xs font-bold text-slate-100 sm:block">{compact(v.amount)}</span></div>)}</div>}
      </div>
      <div className="col-start-2 mt-2 grid text-center font-mono text-xs text-slate-400" style={{ gridTemplateColumns: `repeat(${values.length}, minmax(0, 1fr))` }}>{values.map((v, i) => <span key={i}>{v.label}</span>)}</div>
    </div>
  </section>
}

function Breakdown({ amounts }: { amounts: ReturnType<typeof totals> }) {
  const data = [{ label: 'Purchases', amount: amounts.Purchase, color: colors.Purchase.hex }, { label: 'Expenses', amount: amounts.Expense, color: colors.Expense.hex }, { label: 'Balance', amount: amounts.Balance, color: colors.Sale.hex }]
  const base = data.reduce((sum, item) => sum + Math.max(0, item.amount), 0)
  let last = 0
  const gradient = data.map(({ amount, color }) => { const from = last; last += base ? Math.max(0, amount) / base * 100 : 0; return `${color} ${from}% ${last}%` }).join(', ')
  return <section className={`${panel} p-4 sm:p-5`}><h3 className="flex items-center gap-2 text-lg font-bold"><span className="text-amber-300"><Icon name="bars"/></span> Financial Breakdown</h3><p className="mt-0.5 text-sm text-slate-400">{amounts.Balance < 0 ? 'Spending mix · negative balance excluded' : 'Allocation of total sales'}</p>
    <div className="mt-6 flex flex-wrap items-center justify-center gap-x-5 gap-y-5 sm:justify-between xl:flex-nowrap">
      <div className="grid size-[152px] shrink-0 place-items-center rounded-full p-[13px] shadow-[0_0_28px_-15px_#4bbafa]" style={{ background: base ? `conic-gradient(${gradient})` : '#253144' }}><div className="flex size-full flex-col items-center justify-center rounded-full border border-[#28354a] bg-[#0b1320] text-center"><strong className="font-display text-[25px] leading-none font-bold">{compact(amounts.Sale)}</strong><span className="mt-1 text-sm text-slate-400">Total sales</span></div></div>
      <ul className="min-w-[124px] flex-1 divide-y divide-[#243147]">{data.map(({ label, amount, color }) => <li key={label} className="flex gap-2 py-2"><span className="mt-1.5 size-2.5 shrink-0 rounded-[3px]" style={{ background: color }}/><div><p className="text-sm font-semibold">{label}</p><p className="text-sm text-slate-400">{money(amount)} <span className="whitespace-nowrap">· {base && amount >= 0 ? `${(amount / base * 100).toFixed(1)}%` : '—'}</span></p></div></li>)}</ul>
    </div>
  </section>
}

function Transactions({ rows, title, action }: { rows: Tx[]; title: string; action?: () => void }) {
  return <section className={`${panel} overflow-hidden`}><header className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-5"><h3 className="flex items-center gap-2 text-lg font-bold"><span className="text-amber-300"><Icon name="receipt"/></span>{title}</h3>{action && <button onClick={action} className="flex min-h-11 items-center gap-2 rounded text-sm font-bold text-amber-300 hover:text-white">View all <Icon name="arrow" size={15}/></button>}</header>
    {rows.length ? <table className="w-full text-left text-sm"><thead className="bg-[#111e2e] text-slate-300"><tr><th className="hidden px-4 py-2.5 font-semibold sm:table-cell">Date</th><th className="px-3 py-2.5 font-semibold sm:px-4">Type</th><th className="px-2 py-2.5 font-semibold sm:px-4">Description</th><th className="px-3 py-2.5 text-right font-semibold sm:px-4">Amount</th></tr></thead><tbody className="divide-y divide-[#202c3e]">{rows.map(r => <tr key={r.id}><td className="hidden whitespace-nowrap px-4 py-2.5 text-slate-300 sm:table-cell">{dateLabel(r.date)}</td><td className="px-3 py-2.5 sm:px-4"><span className={`inline-block rounded-md border px-2 py-0.5 text-xs font-bold ${colors[r.kind].tile} ${colors[r.kind].text}`}>{r.kind}</span></td><td className="px-2 py-2.5 break-words [overflow-wrap:anywhere] sm:px-4">{r.description}<span className="block text-sm text-slate-400 sm:hidden">{dateLabel(r.date)}</span></td><td className="whitespace-nowrap px-3 py-2.5 text-right font-semibold tabular-nums sm:px-4">{money(r.amount)}</td></tr>)}</tbody></table> : <p className="px-5 pb-6 text-sm text-slate-400">No transactions in this period.</p>}
  </section>
}

const viewInfo: Record<string, string> = {
  Sales: 'Review food and beverage revenue and record new sales.',
  Purchases: 'Review supplier and stock purchases.',
  Expenses: 'Review operating expenses for the selected period.',
  'Financial Reports': 'Review income, spending and net balance for the selected period.',
  'Cash Management': 'Monitor incoming revenue, outgoing payments and available balance.',
  Inventory: 'Review stock-related purchases. Stock counts are not tracked in this demo.',
  'Staff & Roles': 'Read the demo role permissions. No staff accounts are connected.',
  'Audit Trail': 'Review the transaction activity recorded in this session.',
  Settings: 'Set your dashboard display preferences for this session.',
}

export default function App() {
  const [rows, setRows] = useState(seed)
  const [view, setView] = useState('Overview')
  const [range, setRange] = useState(7)
  const [clock, setClock] = useState(() => new Date())
  const [motion, setMotion] = useState(() => !window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [openNav, setOpenNav] = useState(false)
  const [entry, setEntry] = useState<Kind | null>(null)
  const [message, setMessage] = useState('')
  const dialog = useRef<HTMLDialogElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => { const timer = window.setInterval(() => setClock(new Date()), 30000); return () => window.clearInterval(timer) }, [])
  useEffect(() => { if (entry && !dialog.current?.open) dialog.current?.showModal() }, [entry])
  const navigate = (page: string) => { setView(page); setOpenNav(false); window.scrollTo(0, 0); requestAnimationFrame(() => heading.current?.focus()) }
  const today = dateKey(day())
  const start = dateKey(day(1 - range))
  const selected = rows.filter(r => r.date >= start && r.date <= today).sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id)
  const amounts = totals(selected)
  const previous = totals(rows.filter(r => r.date < start && r.date >= dateKey(day(1 - range * 2))))
  const growth = (key: keyof typeof amounts) => previous[key] === 0 ? null : (amounts[key] - previous[key]) / Math.abs(previous[key]) * 100
  const values = Array.from({ length: range === 7 ? 7 : 6 }, (_, i) => {
    const end = day(range === 7 ? i - 6 : (i - 5) * 5)
    const first = day(range === 7 ? i - 6 : (i - 5) * 5 - 4)
    return { label: range === 7 ? end.toLocaleDateString('en-GB', { weekday: 'short' }) : end.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }), amount: selected.filter(r => r.kind === 'Sale' && r.date >= dateKey(first) && r.date <= dateKey(end)).reduce((sum, r) => sum + r.amount, 0) }
  })
  const browseKind = ({ Sales: 'Sale', Purchases: 'Purchase', Expenses: 'Expense', Inventory: 'Purchase' } as Record<string, Kind>)[view]
  const save = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!entry) return
    const f = new FormData(e.currentTarget)
    const description = String(f.get('description')).trim()
    if (!description) return
    const date = String(f.get('date'))
    setRows(all => [...all, { id: Date.now(), kind: entry, date, description, amount: Number(f.get('amount')) }])
    setMessage(`${entry} recorded for this session.${date < start ? ' It is outside the selected period.' : ''}`)
    dialog.current?.close()
  }
  const sectionControls = <div className="flex flex-wrap items-center gap-2"><label className={`${control} relative`}><Icon name="calendar" size={16}/><span>Last {range} days</span><Icon name="down" size={14}/><select aria-label="Date range" value={range} onChange={e => setRange(Number(e.target.value))} className="absolute inset-0 w-full cursor-pointer appearance-none rounded-lg bg-transparent text-transparent [&>option]:bg-[#121c2b] [&>option]:text-white"><option value={7}>Last 7 days</option><option value={30}>Last 30 days</option></select></label></div>
  return <div className="min-h-screen bg-[#080d17] text-[#f4f6fb]">
    <aside aria-label="Sidebar" className={`z-30 border-r border-[#212b3d] bg-[#0b111d] md:fixed md:inset-y-0 md:left-0 md:flex md:w-[218px] md:flex-col xl:w-[232px] ${openNav ? 'fixed inset-y-0 left-0 flex w-[min(85vw,250px)] flex-col' : 'hidden'}`}>
      <div className="flex min-h-[91px] items-center gap-3 border-b border-[#212b3d] px-5"><div className="grid size-11 shrink-0 place-items-center rounded-xl border border-amber-200/35 bg-gradient-to-b from-[#30271a] to-[#171820] text-amber-300"><Icon name="crown" size={24}/></div><div><div className="font-display text-[25px] leading-none font-bold tracking-wide">TOPCUZ <span className="text-amber-300">PUB</span></div><p className="mt-1 font-mono text-xs tracking-wide text-slate-400">MANAGEMENT SYSTEM</p></div><button onClick={() => setOpenNav(false)} aria-label="Close navigation" className="ml-auto grid size-11 shrink-0 place-items-center rounded-md md:hidden"><Icon name="close"/></button></div>
      <nav aria-label="Main navigation" className="flex-1 overflow-y-auto px-3 py-4">
        {nav.map(([name, icon], i) => <div key={name}>{(i === 0 || i === 6) && <p className="px-3 pt-3 pb-2 font-mono text-xs font-semibold tracking-[.17em] text-slate-400">{i === 0 ? 'WORKSPACE' : 'OPERATIONS'}</p>}<button onClick={() => navigate(name)} aria-current={view === name ? 'page' : undefined} className={`mb-1 flex min-h-11 w-full items-center gap-3 rounded-lg border px-3 text-left text-sm font-semibold ${view === name ? 'border-amber-400/40 bg-[#322819] text-[#ffda79] shadow-[inset_3px_0_0_#f7c85e]' : 'border-transparent text-slate-300 hover:bg-[#151f30] hover:text-white'}`}><Icon name={icon} size={18}/>{name}{view === name && <span className="ml-auto size-1.5 rounded-full bg-amber-300"/>}</button></div>)}
      </nav>
      <div className="mt-auto border-t border-[#212b3d] p-4"><div className="flex items-center gap-3 rounded-xl border border-[#293549] bg-[#101a29] px-3 py-3"><span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[#30271a] text-sm font-bold text-amber-300">TC</span><div><p className="text-sm font-bold">Topcuz Pub</p><p className="text-sm text-slate-400">Demo workspace</p></div></div></div>
    </aside>
    {openNav && <button onClick={() => setOpenNav(false)} aria-label="Dismiss navigation" className="fixed inset-0 z-20 bg-black/70 md:hidden"/>}
    <main className="min-w-0 md:ml-[218px] xl:ml-[232px]">
      <header className="flex min-h-[62px] flex-wrap items-center justify-between gap-x-4 border-b border-[#212b3d] bg-[#0b111d] px-4 py-2 sm:px-6 lg:px-7"><div className="flex items-center gap-2 text-sm text-slate-400"><button onClick={() => setOpenNav(!openNav)} aria-label="Open navigation" aria-expanded={openNav} className="grid size-11 place-items-center rounded-lg border border-[#293549] text-white md:hidden"><Icon name="menu"/></button><span className="hidden sm:inline">Workspace</span><span className="hidden text-slate-500 sm:inline">/</span><span className="font-semibold text-slate-100">{view}</span></div><div className="flex items-center gap-3 text-sm"><span className="hidden items-center gap-2 text-slate-300 sm:flex"><Icon name="calendar" size={16}/><time dateTime={clock.toISOString()}>{clock.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })} <span className="px-1 text-slate-500">·</span> {clock.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</time></span><span className="flex items-center gap-2 rounded-full border border-emerald-300/25 bg-emerald-400/10 px-2.5 py-1.5 text-xs font-bold tracking-wide text-emerald-300"><span className="size-1.5 rounded-full bg-emerald-300"/> DEMO MODE</span></div></header>
      <div className="mx-auto max-w-[1680px] space-y-5 px-3 py-4 sm:px-6 lg:px-7">
        {view === 'Overview' && <Hero motion={motion} toggle={() => setMotion(!motion)}/>}
        <section className="flex flex-wrap items-end justify-between gap-3"><div><div className="mb-1 flex items-center gap-2 font-mono text-xs font-semibold tracking-[.17em] text-amber-300"><span className="h-px w-5 bg-amber-300"/> {view === 'Overview' ? 'PERFORMANCE DASHBOARD' : 'TOPCUZ WORKSPACE'}</div><h2 ref={heading} tabIndex={-1} className="font-display text-[34px] leading-tight font-bold sm:text-[40px]">{view === 'Overview' ? 'Financial Overview' : view}</h2><p className="mt-0.5 text-sm text-slate-400">{view === 'Overview' ? "Keep your finger on the pulse of your business." : viewInfo[view]}</p></div>{!['Settings', 'Staff & Roles'].includes(view) && sectionControls}</section>
        <div role="status" className={message ? 'flex items-center justify-between gap-3 rounded-lg border border-emerald-300/25 bg-emerald-400/10 px-4 text-sm text-emerald-200' : 'sr-only'}>{message}{message && <button onClick={() => setMessage('')} aria-label="Dismiss message" className="grid size-11 shrink-0 place-items-center rounded"><Icon name="close" size={17}/></button>}</div>
        {['Overview', 'Financial Reports', 'Cash Management', 'Sales', 'Purchases', 'Expenses'].includes(view) && <div className={`grid gap-3 ${browseKind ? 'sm:grid-cols-2' : 'sm:grid-cols-2 xl:grid-cols-4'}`}>{metrics.filter(m => !browseKind || m.key === browseKind).map(m => {
          const change = growth(m.key)
          return <article key={m.key} className={`${panel} relative overflow-hidden p-4`}><div className="absolute inset-x-4 top-0 h-px opacity-65" style={{ background: `linear-gradient(90deg, ${colors[m.key].hex}, transparent)` }}/><div className="flex items-center gap-3"><span className={`grid size-10 shrink-0 place-items-center rounded-lg border ${colors[m.key].text} ${colors[m.key].tile}`}><Icon name={m.icon}/></span><div className="min-w-0"><p className="text-sm font-semibold text-slate-300">{m.name}</p><p className="font-display text-[clamp(1.55rem,2.1vw,2.12rem)] leading-tight font-bold break-words tabular-nums">{money(amounts[m.key])}</p></div></div><p className="mt-2.5 flex flex-wrap items-center gap-x-1.5 text-sm text-slate-400">{change === null ? 'No prior-period comparison' : <><span className={`inline-flex items-center gap-1 font-bold ${change < 0 ? 'text-rose-300' : colors[m.key].text}`}><span className={change < 0 ? 'rotate-90' : ''}><Icon name="up" size={13}/></span>{pct(change)}</span> vs previous period</>}</p></article>
        })}</div>}
        {view === 'Overview' && <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">{kinds.map((kind, i) => <button key={kind} onClick={() => setEntry(kind)} className={`flex min-h-11 items-center justify-center gap-2 rounded-lg border px-2 text-sm font-bold transition hover:brightness-125 ${['border-amber-300 bg-gradient-to-r from-[#ffdd85] to-[#edaf38] text-[#211405]', 'border-[#3260a0] bg-[#13284f] text-[#c7e1ff]', 'border-[#78334e] bg-[#35192a] text-[#ffd4df]'][i]}`}><Icon name="plus" size={18}/> New {kind}</button>)}<button onClick={() => navigate('Financial Reports')} className="flex min-h-11 items-center justify-center gap-2 rounded-lg border border-[#63438b] bg-[#261c43] px-2 text-sm font-bold text-[#eadbff] hover:brightness-125"><Icon name="bars" size={18}/> View Reports</button></div>}
        {['Overview', 'Financial Reports'].includes(view) && <div className="grid gap-4 xl:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]"><SalesChart values={values}/><Breakdown amounts={amounts}/></div>}
        {['Overview', 'Financial Reports', 'Cash Management', 'Audit Trail', 'Sales', 'Purchases', 'Expenses', 'Inventory'].includes(view) && <div className={`grid gap-4 ${view === 'Overview' ? 'xl:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]' : ''}`}>
          {browseKind && view !== 'Inventory' && <button onClick={() => setEntry(browseKind)} className={`${control} w-fit`}><Icon name="plus" size={17}/> New {browseKind}</button>}
          <Transactions title={view === 'Overview' ? 'Recent Transactions' : view === 'Audit Trail' ? 'Transaction Activity' : view === 'Inventory' ? 'Stock Purchases' : 'Transactions'} rows={view === 'Overview' ? selected.slice(0, 5) : selected.filter(r => !browseKind || r.kind === browseKind)} action={view === 'Overview' ? () => navigate('Audit Trail') : undefined}/>
          {view === 'Overview' && <section className={`${panel} p-4 sm:p-5`}><h3 className="flex items-center gap-2 text-lg font-bold"><span className="text-amber-300"><Icon name="bolt"/></span> Quick Insights</h3><div className="mt-4 grid grid-cols-3 gap-2">{kinds.map((k, i) => { const change = growth(k); return <div key={k} className="rounded-xl border border-[#27364b] bg-[#0f1b2b] px-1 py-3 text-center"><div className={`flex justify-center ${colors[k].text}`}><Icon name={metrics[i].icon}/></div><p className={`mt-2 font-display text-[22px] font-bold ${change !== null && change < 0 ? 'text-rose-300' : colors[k].text}`}>{change === null ? '—' : pct(change)}</p><p className="text-sm text-slate-300">{['Sales', 'Purchases', 'Expenses'][i]}</p></div> })}</div><p className="mt-4 text-sm text-slate-400">Compared with the preceding {range} days.</p></section>}
        </div>}
        {view === 'Staff & Roles' && <section className={`${panel} divide-y divide-[#233044] px-5`}>{[['Manager', 'Access to financial reports and all demo transactions.'], ['Cashier', 'Records new sales and reviews sales activity.'], ['Stock team', 'Reviews stock purchases and supplier activity.']].map(([name, desc]) => <div key={name} className="flex gap-3 py-4"><span className="text-amber-300"><Icon name="users"/></span><div><h3 className="font-bold">{name}</h3><p className="mt-1 text-sm text-slate-400">{desc}</p></div></div>)}</section>}
        {view === 'Settings' && <section className={`${panel} flex flex-wrap items-center justify-between gap-3 p-5`}><div><h3 className="font-bold">Racing banner motion</h3><p className="mt-1 text-sm text-slate-400">Play or pause the chase animation on the overview.</p></div><button onClick={() => setMotion(!motion)} aria-pressed={motion} className={control}><Icon name={motion ? 'pause' : 'play'} size={16}/>{motion ? 'Motion on' : 'Motion off'}</button></section>}
        <footer className="pb-2 text-sm text-slate-400">Demo data · Changes are kept only while this dashboard is open.</footer>
      </div>
    </main>
    <dialog ref={dialog} onClose={() => setEntry(null)} aria-labelledby="entry-title" className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-[#37445b] bg-[#0e1726] p-5 text-white shadow-2xl backdrop:bg-[#02050bd9]">
      {entry && <form onSubmit={save} className="space-y-4"><header className="flex items-center justify-between gap-3"><h2 id="entry-title" className="font-display text-3xl font-bold">New {entry}</h2><button type="button" onClick={() => dialog.current?.close()} aria-label="Close form" className={control}><Icon name="close" size={18}/></button></header><label className="block text-sm font-semibold">Description<input name="description" required pattern={String.raw`.*\S.*`} maxLength={100} placeholder="e.g. Food and beverage sales" className="mt-1 block min-h-11 w-full rounded-lg border border-[#37445b] bg-[#151f30] px-3"/></label><label className="block text-sm font-semibold">Amount (N$)<input name="amount" type="number" required min="0.01" max="99999999" step="0.01" placeholder="0.00" className="mt-1 block min-h-11 w-full rounded-lg border border-[#37445b] bg-[#151f30] px-3"/></label><label className="block text-sm font-semibold">Date<input name="date" type="date" required defaultValue={today} max={today} className="mt-1 block min-h-11 w-full rounded-lg border border-[#37445b] bg-[#151f30] px-3 [color-scheme:dark]"/></label><p className="text-sm text-slate-400">This entry is saved for the current session only.</p><button type="submit" className="min-h-11 w-full rounded-lg bg-amber-300 px-4 text-sm font-bold text-[#211405] hover:bg-amber-200">Save {entry.toLowerCase()}</button></form>}
    </dialog>
  </div>
}
