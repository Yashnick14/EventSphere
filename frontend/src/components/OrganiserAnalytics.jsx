import { useState } from "react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, PieChart, Pie, ResponsiveContainer } from "recharts";
import { dateLabel } from "../utils/format";

const format = value => value.toLocaleString("en-US");
const money = value => "LKR " + format(value);

export default function OrganiserAnalytics({ rows }) {
  const [selected, setSelected] = useState("");
  const choice = rows.find(item => item.eventId === selected);
  const visible = choice ? [choice] : rows;
  const sum = key => visible.reduce((total, item) => total + item[key], 0);
  const difference = sum("capacity") - sum("sold") - sum("held") - sum("available");
  const distribution = [
    { name: "Sold", value: sum("sold"), fill: "#005dcc" },
    { name: "On hold", value: sum("held"), fill: "#e69522" },
    { name: "Available", value: sum("available"), fill: "#aed6ff" },
  ];
  if (difference > 0) distribution.push({ name: "Needs review", value: difference, fill: "#64748b" });

  const cards = [
    ["Published events", visible.length], ["Admissions sold", sum("sold")],
    ["On hold", sum("held")], ["Available capacity", sum("available")],
    ["Checked in", sum("checkedIn")], ["Unused admissions", sum("valid")],
  ];
  const revenue = [...visible].sort((a,b) => b.revenue - a.revenue)
    .map((item, i) => ({...item, label: (i+1) + ". " + (item.title.length > 17 ? item.title.slice(0,16) + "…" : item.title)}));

  return <div className="mb-9 space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-gradient-to-r from-[#061429] to-[#003a80] p-6 text-white">
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-sky-200">Gross ticket sales</p>
        <p className="mt-2 text-3xl font-semibold">{money(sum("revenue"))}</p>
        <p className="mt-2 text-xs text-blue-100">Confirmed sandbox payments · Before fees</p>
      </div>
      <label className="w-full min-w-0 text-sm sm:w-80">Filter analytics
        <select value={choice?.eventId || ""} onChange={e=>setSelected(e.target.value)} className="field text-slate-900">
          <option value="">All published events</option>
          {rows.map(row=><option key={row.eventId} value={row.eventId}>{row.title} · {dateLabel(row.eventDate)}</option>)}
        </select>
      </label>
    </div>
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
      {cards.map(([title,value])=><article key={title} className="es-box p-4">
        <p className="text-sm text-slate-600">{title}</p>
        <strong className="mt-2 block text-2xl font-semibold tabular-nums">{format(value)}</strong>
        {title === "Available capacity" && (
          <p className="mt-1 text-xs font-medium text-deep">of {format(sum("capacity"))} total tickets</p>
        )}
      </article>)}
    </div>
    {!rows.length ? <p>Publish an event to see its sales and ticket availability.</p> :
      <div className="grid gap-5 lg:grid-cols-[1.45fr_1fr]">
        <section className="es-box min-w-0 p-5">
          <h3 className="mb-5 text-xl font-semibold">Revenue by event</h3>
          {sum("revenue") === 0 ? <p className="es-muted">No paid bookings for this selection yet.</p> :
            <div className="max-h-80 overflow-auto">
              <ResponsiveContainer width="100%" height={Math.max(190, revenue.length * 50 + 40)}>
                <BarChart layout="vertical" data={revenue} margin={{right:24,left:0}}>
                  <CartesianGrid horizontal={false} stroke="#e1e9f3" strokeDasharray="3 4"/>
                  <XAxis type="number" tick={{fontSize:11}} tickFormatter={v=>v.toLocaleString("en",{notation:"compact"})}/>
                  <YAxis type="category" dataKey="label" width={114} tick={{fontSize:11}} interval={0} tickLine={false} axisLine={false}/>
                  <Tooltip formatter={v=>[money(v),"Revenue"]} labelFormatter={(_,p)=>p[0]?.payload.title}/>
                  <Bar dataKey="revenue" fill="#005dcc" radius={[0,6,6,0]} maxBarSize={24} isAnimationActive={false}/>
                </BarChart>
              </ResponsiveContainer>
            </div>}
          <details className="mt-3 text-sm"><summary className="cursor-pointer text-deep">View exact amounts</summary>
            {revenue.map(row=><p className="mt-2 flex flex-wrap justify-between gap-2" key={row.eventId}>
              <span>{row.title} · {dateLabel(row.eventDate)}</span><strong>{money(row.revenue)}</strong>
            </p>)}
          </details>
        </section>
        <section className="es-box min-w-0 p-5">
          <h3 className="text-xl font-semibold">Ticket distribution</h3>
          {difference < 0 ? <p className="es-muted">Capacity changed during this update. Refresh for the latest totals.</p> : <>
            <div className="relative">
              <ResponsiveContainer width="100%" height={196}>
                <PieChart><Pie data={distribution.filter(d=>d.value>0)} dataKey="value" nameKey="name"
                  innerRadius={64} outerRadius={86} startAngle={90} endAngle={-270} isAnimationActive={false}/>
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 grid place-content-center text-center">
                <strong className="text-lg">{format(sum("capacity"))}</strong><span className="text-xs text-slate-500">Capacity</span>
              </div>
            </div>
            {difference > 0 && <p className="es-muted">Some unavailable places have no matching sale or active hold. Check pending reservations and expiry dates.</p>}
            {distribution.map(d=><div key={d.name} className="mt-2 flex items-center gap-2 text-sm">
              <span className="size-3 rounded-full" style={{backgroundColor:d.fill}}/>{d.name}
              <strong className="ml-auto">{format(d.value)}</strong>
            </div>)}
          </>}
        </section>
      </div>}
  </div>;
}

